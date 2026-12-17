/**
 * DB Persistence Layer for Agent Swarm
 *
 * All database operations for swarm tasks are centralized here.
 * This separation means the orchestrator never holds a raw db reference —
 * all queries go through typed, validated functions.
 *
 * Idempotency guarantee: resetOrphanedTasks() is called on swarm init
 * to reset any tasks left in 'running' state from a previous server crash.
 */

import { db } from "@/lib/db";
import {
  agentSwarmTasks,
  agentSteps,
  swarmFeedback,
} from "@/lib/db/schema";
import { eq, and, inArray } from "drizzle-orm";
import type { OrchestratorPlan, PlanStep } from "./types";

// ── Swarm Task CRUD ──────────────────────────────────────────────────────────

export async function createSwarmTask(userId: string, goal: string) {
  const [task] = await db
    .insert(agentSwarmTasks)
    .values({ userId, goal, status: "pending" })
    .returning();
  return task;
}

export async function getSwarmTask(taskId: string) {
  return db.query.agentSwarmTasks.findFirst({
    where: eq(agentSwarmTasks.id, taskId),
    with: { steps: { orderBy: (s, { asc }) => [asc(s.stepOrder)] }, feedback: true },
  });
}

export async function getSwarmTasksByUser(userId: string) {
  return db.query.agentSwarmTasks.findMany({
    where: eq(agentSwarmTasks.userId, userId),
    orderBy: (t, { desc }) => [desc(t.createdAt)],
    with: { steps: { orderBy: (s, { asc }) => [asc(s.stepOrder)] } },
  });
}

export async function updateSwarmStatus(
  taskId: string,
  status: string,
  extras?: { finalResult?: string; pauseReason?: string; plan?: OrchestratorPlan }
) {
  await db
    .update(agentSwarmTasks)
    .set({
      status,
      updatedAt: new Date(),
      pausedAt: status === "paused" ? new Date() : undefined,
      ...(extras?.finalResult && { finalResult: extras.finalResult }),
      ...(extras?.pauseReason && { pauseReason: extras.pauseReason }),
      ...(extras?.plan && { plan: extras.plan }),
    })
    .where(eq(agentSwarmTasks.id, taskId));
}

export async function savePlanToTask(taskId: string, plan: OrchestratorPlan) {
  await db
    .update(agentSwarmTasks)
    .set({ plan, status: "running", updatedAt: new Date() })
    .where(eq(agentSwarmTasks.id, taskId));
}

/** Count active (pending | running | paused) swarms for a user */
export async function countActiveSwarmsByUser(userId: string): Promise<number> {
  const active = await db.query.agentSwarmTasks.findMany({
    where: and(
      eq(agentSwarmTasks.userId, userId),
      inArray(agentSwarmTasks.status, ["pending", "running", "paused"])
    ),
    columns: { id: true },
  });
  return active.length;
}

/**
 * Idempotency fix: On server restart, any task left in 'running' state
 * (server crashed mid-execution) is reset to 'paused' so the user can
 * manually resume it. Prevents phantom reprocessing.
 */
export async function resetOrphanedTasks() {
  try {
    await db
      .update(agentSwarmTasks)
      .set({
        status: "paused",
        pauseReason: "Server restart — please resume to continue",
        updatedAt: new Date(),
      })
      .where(eq(agentSwarmTasks.status, "running"));
  } catch (err) {
    console.error("[db-persistence] Failed to reset orphaned tasks:", err);
  }
}

// ── Agent Step CRUD ──────────────────────────────────────────────────────────

export async function createAgentSteps(swarmTaskId: string, plan: OrchestratorPlan) {
  const rows = plan.steps.map((step: PlanStep) => ({
    swarmTaskId,
    agentType: step.agentType,
    stepOrder: step.stepOrder,
    status: "queued",
    inputContext: step.taskDescription,
  }));

  const created = await db.insert(agentSteps).values(rows).returning();
  return created;
}

export async function updateStepStatus(
  stepId: string,
  status: string,
  extras?: {
    output?: string;
    model?: string;
    provider?: string;
    durationMs?: number;
    errorMessage?: string;
  }
) {
  await db
    .update(agentSteps)
    .set({
      status,
      completedAt: status === "completed" || status === "failed" ? new Date() : undefined,
      ...(extras?.output && { output: extras.output }),
      ...(extras?.model && { model: extras.model }),
      ...(extras?.provider && { provider: extras.provider }),
      ...(extras?.durationMs !== undefined && { durationMs: extras.durationMs }),
      ...(extras?.errorMessage && { errorMessage: extras.errorMessage }),
    })
    .where(eq(agentSteps.id, stepId));
}

export async function getStepById(stepId: string) {
  return db.query.agentSteps.findFirst({
    where: eq(agentSteps.id, stepId),
  });
}

// ── Feedback CRUD ────────────────────────────────────────────────────────────

export async function addFeedback(swarmTaskId: string, message: string) {
  const [row] = await db
    .insert(swarmFeedback)
    .values({ swarmTaskId, message })
    .returning();
  return row;
}

export async function consumeUnreadFeedback(swarmTaskId: string) {
  const rows = await db.query.swarmFeedback.findMany({
    where: and(
      eq(swarmFeedback.swarmTaskId, swarmTaskId),
      eq(swarmFeedback.consumed, false)
    ),
    orderBy: (f, { asc }) => [asc(f.injectedAt)],
  });

  if (rows.length === 0) return null;

  // Mark consumed
  await db
    .update(swarmFeedback)
    .set({ consumed: true })
    .where(inArray(swarmFeedback.id, rows.map((r) => r.id)));

  return rows.map((r) => r.message).join("\n\n---\nUser feedback: ");
}

export async function getSwarmStatus(taskId: string): Promise<string | null> {
  const task = await db.query.agentSwarmTasks.findFirst({
    where: eq(agentSwarmTasks.id, taskId),
    columns: { status: true },
  });
  return task?.status ?? null;
}
