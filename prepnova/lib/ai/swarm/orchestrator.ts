/**
 * Swarm Orchestrator — The Main Execution Engine
 *
 * This is the "conductor" of the agent swarm. It:
 * 1. Calls the Orchestrator Agent to decompose the user's goal into steps
 * 2. Saves the plan to the DB
 * 3. Executes steps in dependency order — parallelizable steps run concurrently
 * 4. After each step: checks for pause, injects user feedback, publishes SSE events
 * 5. On completion: saves final result and publishes "completed" event
 *
 * Scale design:
 * - This function runs fire-and-forget (void) from the API route
 * - It does NOT block any HTTP response
 * - All state is persisted in DB — crash recovery is handled via resetOrphanedTasks()
 * - Per-user concurrency is enforced BEFORE this runs (in the API route)
 */

import { runOrchestrator, runAgent } from "./agents";
import {
  createSwarmTask,
  savePlanToTask,
  createAgentSteps,
  updateStepStatus,
  updateSwarmStatus,
  getSwarmStatus,
  consumeUnreadFeedback,
} from "./db-persistence";
import { publishSwarmEvent } from "./redis-bus";
import { OrchestratorPlan, PlanStep } from "./types";
import type { AgentType, AgentModelOverrides } from "./types";
import { z } from "zod";

const POLL_INTERVAL_MS = 2000; // Check for pause/resume every 2 seconds
const MAX_STEP_RETRIES = 1;   // Retry failed steps once before marking failed

/**
 * Main entry point. Called fire-and-forget from POST /api/swarm.
 * Returns the swarmTaskId immediately; execution happens asynchronously.
 *
 * @param agentModels - Optional per-agent model overrides selected by the user
 *   in SwarmStartForm. When provided, the specified model/provider is used for
 *   that agent instead of the circuit-breaker default.
 */
export async function startSwarm(
  userId: string,
  goal: string,
  agentModels?: AgentModelOverrides,
  ollamaBaseUrl?: string
): Promise<string> {
  const task = await createSwarmTask(userId, goal);
  const swarmTaskId = task.id;

  // Fire-and-forget: do not await
  void executeSwarm(swarmTaskId, goal, agentModels, ollamaBaseUrl).catch(async (err) => {
    console.error(`[orchestrator:${swarmTaskId}] Fatal error:`, err);
    await updateSwarmStatus(swarmTaskId, "failed").catch(() => {});
    await publishSwarmEvent(swarmTaskId, {
      event: "failed",
      swarmTaskId,
      errorMessage: err instanceof Error ? err.message : "Unknown error",
    }).catch(() => {});
  });

  return swarmTaskId;
}

async function executeSwarm(
  swarmTaskId: string,
  goal: string,
  agentModels?: AgentModelOverrides,
  ollamaBaseUrl?: string
): Promise<void> {
  // 1. Announce start
  await publishSwarmEvent(swarmTaskId, { event: "started", swarmTaskId, goal });
  await updateSwarmStatus(swarmTaskId, "running");

  // 2. Plan the swarm
  console.log(`[orchestrator:${swarmTaskId}] Planning...`);
  let plan: OrchestratorPlan;
  try {
    const rawPlan = await runOrchestrator(goal);
    plan = parsePlan(rawPlan, goal);
  } catch (err) {
    console.error(`[orchestrator:${swarmTaskId}] Planning failed:`, err);
    // Fallback: simple linear 3-step plan
    plan = buildFallbackPlan(goal);
  }

  await savePlanToTask(swarmTaskId, plan);
  await publishSwarmEvent(swarmTaskId, { event: "plan_ready", swarmTaskId, plan });

  // 3. Create step rows in DB
  const dbSteps = await createAgentSteps(swarmTaskId, plan);

  // Map stepOrder → DB row ID
  const stepIdByOrder = new Map<number, string>(
    dbSteps.map((s) => [s.stepOrder, s.id])
  );

  // 4. Execute steps respecting dependencies
  const outputByOrder = new Map<number, string>(); // accumulated context
  const completedOrders = new Set<number>();

  const allOrders = plan.steps.map((s) => s.stepOrder);

  while (completedOrders.size < allOrders.length) {
    // Find steps whose dependencies are all satisfied
    const ready = plan.steps.filter(
      (s) =>
        !completedOrders.has(s.stepOrder) &&
        (s.dependsOn ?? []).every((dep) => completedOrders.has(dep))
    );

    if (ready.length === 0) {
      // Deadlock guard: if steps remain but none are ready, something is wrong
      // with the plan's dependsOn chain. Force-unblock all remaining steps.
      console.warn(`[orchestrator:${swarmTaskId}] Deadlock detected — force-advancing remaining steps`);
      const stuck = plan.steps.filter((s) => !completedOrders.has(s.stepOrder));
      for (const step of stuck) {
        // Run them sequentially as fallback
        const ctx = buildContext(plan.steps, outputByOrder);
        const out = await executeStep(swarmTaskId, step, stepIdByOrder, ctx, null);
        outputByOrder.set(step.stepOrder, out);
        completedOrders.add(step.stepOrder);
      }
      break;
    }

    // Check for pause BEFORE executing next batch
    await waitIfPaused(swarmTaskId);

    // Gather user feedback (if any was submitted while paused)
    const feedback = await consumeUnreadFeedback(swarmTaskId);
    if (feedback) {
      await publishSwarmEvent(swarmTaskId, {
        event: "resumed",
        swarmTaskId,
        feedbackMessage: feedback,
      });
    }

    // Build accumulated context string from completed steps
    const accumulatedContext = buildContext(plan.steps, outputByOrder);

    // Execute parallelizable steps concurrently, sequential steps one-by-one
    const parallelBatch = ready.filter((s) => s.canParallelize);
    const sequentialSteps = ready.filter((s) => !s.canParallelize);

    // Run parallel steps together
    if (parallelBatch.length > 0) {
      const results = await Promise.allSettled(
        parallelBatch.map((step) =>
          executeStep(swarmTaskId, step, stepIdByOrder, accumulatedContext, feedback, 0, agentModels, ollamaBaseUrl)
        )
      );
      results.forEach((result, i) => {
        const step = parallelBatch[i];
        if (result.status === "fulfilled") {
          outputByOrder.set(step.stepOrder, result.value);
          completedOrders.add(step.stepOrder);
        } else {
          console.error(`[step:${step.agentType}] Failed:`, result.reason);
          completedOrders.add(step.stepOrder); // Move on
        }
      });
    }

    // Run sequential steps one by one
    for (const step of sequentialSteps) {
      await waitIfPaused(swarmTaskId);
      const updatedFeedback = await consumeUnreadFeedback(swarmTaskId);
      const updatedContext = buildContext(plan.steps, outputByOrder);

      const output = await executeStep(
        swarmTaskId,
        step,
        stepIdByOrder,
        updatedContext,
        updatedFeedback ?? feedback,
        0,
        agentModels,
        ollamaBaseUrl
      );
      outputByOrder.set(step.stepOrder, output);
      completedOrders.add(step.stepOrder);
    }
  }

  // 5. Compile final result (Writer's output is the primary result)
  const writerStep = plan.steps.find((s) => s.agentType === "writer");
  const reviewerStep = plan.steps.find((s) => s.agentType === "reviewer");

  const writerOutput = writerStep ? outputByOrder.get(writerStep.stepOrder) ?? "" : "";
  const reviewerOutput = reviewerStep ? outputByOrder.get(reviewerStep.stepOrder) ?? "" : "";

  const finalResult = [
    writerOutput,
    reviewerOutput ? `\n\n---\n### 🔎 Critic's Review\n${reviewerOutput}` : "",
  ]
    .filter(Boolean)
    .join("")
    || buildContext(plan.steps, outputByOrder); // Fallback: all outputs if no writer

  // 6. Save and announce completion
  await updateSwarmStatus(swarmTaskId, "completed", { finalResult });
  await publishSwarmEvent(swarmTaskId, {
    event: "completed",
    swarmTaskId,
    result: finalResult,
  });

  console.log(`[orchestrator:${swarmTaskId}] ✅ Completed`);
}

async function executeStep(
  swarmTaskId: string,
  step: PlanStep,
  stepIdByOrder: Map<number, string>,
  accumulatedContext: string,
  userFeedback?: string | null,
  retryCount = 0,
  agentModels?: AgentModelOverrides,
  ollamaBaseUrl?: string
): Promise<string> {
  const stepId = stepIdByOrder.get(step.stepOrder)!;
  const agentType = step.agentType as Exclude<AgentType, "orchestrator">;

  // Resolve the user-selected model override for this agent (if any)
  const modelOverride = agentModels?.[agentType];

  // Mark step as running
  await updateStepStatus(stepId, "running");
  await publishSwarmEvent(swarmTaskId, {
    event: "step_started",
    swarmTaskId,
    stepId,
    agentType,
    taskDescription: step.taskDescription,
    // Use the override provider if set, otherwise default to gemini (circuit-breaker picks Gemini by default)
    provider: modelOverride?.provider ?? "gemini",
  });

  try {
    const result = await runAgent(
      agentType,
      step.taskDescription,
      accumulatedContext,
      userFeedback,
      modelOverride,
      ollamaBaseUrl
    );

    await updateStepStatus(stepId, "completed", {
      output: result.output,
      model: result.model,
      provider: result.provider,
      durationMs: result.durationMs,
    });

    await publishSwarmEvent(swarmTaskId, {
      event: "step_complete",
      swarmTaskId,
      stepId,
      agentType,
      outputPreview: result.output.substring(0, 200),
      durationMs: result.durationMs,
      provider: result.provider,
    });

    return result.output;
  } catch (err) {
    console.error(`[step:${agentType}] Error (attempt ${retryCount + 1}):`, err);

    if (retryCount < MAX_STEP_RETRIES) {
      console.log(`[step:${agentType}] Retrying...`);
      await new Promise((r) => setTimeout(r, 2000));
      return executeStep(
        swarmTaskId,
        step,
        stepIdByOrder,
        accumulatedContext,
        userFeedback,
        retryCount + 1,
        agentModels,
        ollamaBaseUrl
      );
    }

    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    await updateStepStatus(stepId, "failed", { errorMessage });
    await publishSwarmEvent(swarmTaskId, {
      event: "step_failed",
      swarmTaskId,
      stepId,
      agentType,
      errorMessage,
    });

    // Return empty string — swarm continues with partial context
    return `[${agentType} step failed: ${errorMessage}]`;
  }
}

/**
 * Poll the DB every 2 seconds while the task is paused.
 * Exits when status returns to 'running' or the task is completed/failed.
 */
async function waitIfPaused(swarmTaskId: string): Promise<void> {
  let status = await getSwarmStatus(swarmTaskId);

  while (status === "paused") {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    status = await getSwarmStatus(swarmTaskId);

    if (status === "failed" || status === "completed") {
      throw new Error(`Swarm ${swarmTaskId} was ${status} while paused`);
    }
  }
}

function buildContext(
  steps: PlanStep[],
  outputByOrder: Map<number, string>
): string {
  const parts: string[] = [];
  for (const step of steps) {
    const output = outputByOrder.get(step.stepOrder);
    if (output) {
      parts.push(`### ${step.agentType.toUpperCase()} output:\n${output}`);
    }
  }
  return parts.join("\n\n---\n\n");
}

// Issue F: Zod schema for the LLM-generated plan.
// The orchestrator LLM JSON output controls which agents run, in what order,
// and with what task descriptions. Without validation, a prompt injection that
// makes the LLM return a crafted plan could run arbitrary task descriptions.
// Zod enforces:
//   - agentType is a member of the known allowlist (not an arbitrary string)
//   - taskDescription is capped at 500 chars (limits injection surface for downstream agents)
//   - dependsOn contains only non-negative integers (prevents graph manipulation)
const PlanStepSchema = z.object({
  stepOrder: z.number().int().nonnegative(),
  agentType: z.enum(["researcher", "analyst", "writer", "reviewer"]),
  taskDescription: z.string().min(1).max(500).transform((s) => s.trim()),
  dependsOn: z.array(z.number().int().nonnegative()).optional().default([]),
  canParallelize: z.boolean().optional().default(false),
});

const OrchestratorPlanSchema = z.object({
  summary: z.string().max(300).optional(),
  steps: z.array(PlanStepSchema).min(1).max(8),
});

function parsePlan(rawPlan: string, goal: string): OrchestratorPlan {
  // Strip markdown code blocks if AI wrapped JSON in them
  const cleaned = rawPlan
    .replace(/```json\n?/g, "")
    .replace(/```\n?/g, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    if (!parsed.steps || !Array.isArray(parsed.steps) || parsed.steps.length === 0) {
      throw new Error("Invalid plan structure");
    }

    // ── Zod-validate the LLM output before using it ─────────────────────────────────
    // If validation fails (e.g., unknown agentType or task too long), fallback.
    const validated = OrchestratorPlanSchema.safeParse(parsed);
    if (!validated.success) {
      console.warn("[orchestrator] Plan failed Zod validation, using fallback:", validated.error.issues);
      return buildFallbackPlan(goal);
    }

    // ── Normalise stepOrders to 0,1,2,... regardless of what LLM returned ──
    // (LLMs often return 1,2,3,4 instead of 0,1,2,3, breaking dependsOn lookups)
    const sorted = [...validated.data.steps].sort(
      (a: { stepOrder: number }, b: { stepOrder: number }) => a.stepOrder - b.stepOrder
    );
    const orderMap = new Map<number, number>();
    sorted.forEach((s: { stepOrder: number }, i: number) => orderMap.set(s.stepOrder, i));

    const normalised = sorted.map((s: z.infer<typeof PlanStepSchema>, i: number) => ({
      ...s,
      agentType: s.agentType as AgentType,
      stepOrder: i,
      canParallelize: s.canParallelize ?? false,
      dependsOn: (s.dependsOn ?? [])
        .map((d: number) => orderMap.get(d) ?? -1)
        .filter((d: number) => d >= 0 && d < i), // only valid back-references
    }));

    return {
      summary: validated.data.summary ?? `Executing: ${goal.substring(0, 80)}`,
      steps: normalised,
    };
  } catch (err) {
    console.warn("[orchestrator] Failed to parse plan, using fallback:", err);
    return buildFallbackPlan(goal);
  }
}

function buildFallbackPlan(goal: string): OrchestratorPlan {
  return {
    summary: `Executing: ${goal.substring(0, 80)}`,
    steps: [
      {
        stepOrder: 0,
        agentType: "researcher",
        taskDescription: `Research and gather comprehensive information about: ${goal}`,
        dependsOn: [],
        canParallelize: false,
      },
      {
        stepOrder: 1,
        agentType: "analyst",
        taskDescription: `Analyze the research findings and extract key insights and patterns related to: ${goal}`,
        dependsOn: [0],
        canParallelize: false,
      },
      {
        stepOrder: 2,
        agentType: "writer",
        taskDescription: `Write a comprehensive, well-structured response based on the research and analysis for: ${goal}`,
        dependsOn: [1],
        canParallelize: false,
      },
      {
        stepOrder: 3,
        agentType: "reviewer",
        taskDescription: `Review the written output for accuracy, completeness, and quality. Suggest improvements.`,
        dependsOn: [2],
        canParallelize: false,
      },
    ],
  };
}
