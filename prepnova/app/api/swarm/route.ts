/**
 * POST /api/swarm
 * Start a new AI Agent Swarm task.
 *
 * Scale design:
 * - Returns 202 Accepted immediately with swarmTaskId
 * - Actual execution runs fire-and-forget (does not block response)
 * - Client subscribes to /api/swarm/[id]/stream for live updates
 * - Max 2 concurrent active swarms per user (DB-enforced)
 *
 * GET /api/swarm
 * List the current user's swarm tasks.
 */

import { auth } from "@/auth";
import { startSwarm } from "@/lib/ai/swarm/orchestrator";
import { countActiveSwarmsByUser, getSwarmTasksByUser } from "@/lib/ai/swarm/db-persistence";
import { checkDistributedRateLimit, swarmLimiter } from "@/lib/rate-limit";
import { z } from "zod";
import type { AgentModelOverrides } from "@/lib/ai/swarm/types";
import { getOllamaUrlForUser } from "@/lib/ai/get-ollama-url";

export const maxDuration = 10; // Route itself is fast — orchestrator runs async

// Zod schema for per-agent model overrides submitted from SwarmStartForm
const AgentModelOverrideSchema = z.object({
  model: z.string().min(1).max(120),
  provider: z.enum(["gemini", "ollama"]),
});

const AgentModelsSchema = z.object({
  researcher: AgentModelOverrideSchema.optional(),
  analyst:    AgentModelOverrideSchema.optional(),
  writer:     AgentModelOverrideSchema.optional(),
  reviewer:   AgentModelOverrideSchema.optional(),
}).optional();

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // Rate limit: 2 starts per 30 seconds per user
    const { success: rateLimitOk } = await checkDistributedRateLimit(userId, swarmLimiter);
    if (!rateLimitOk) {
      return Response.json(
        { error: "Too many swarm requests. Please wait 30 seconds." },
        { status: 429 }
      );
    }

    // Concurrency cap: max 2 active swarms per user
    // (prevents one user from running 10 parallel agent groups)
    const activeCount = await countActiveSwarmsByUser(userId);
    if (activeCount >= 2) {
      return Response.json(
        {
          error:
            "You already have 2 active swarm tasks. Please wait for one to complete or pause it.",
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const goal = typeof body.goal === "string" ? body.goal.trim() : "";
    if (!goal || goal.length < 10) {
      return Response.json(
        { error: "Goal must be at least 10 characters." },
        { status: 400 }
      );
    }
    if (goal.length > 2000) {
      return Response.json(
        { error: "Goal must be under 2000 characters." },
        { status: 400 }
      );
    }

    // Parse and validate per-agent model overrides (optional)
    const agentModelsResult = AgentModelsSchema.safeParse(body.agentModels);
    const agentModels: AgentModelOverrides | undefined = agentModelsResult.success
      ? agentModelsResult.data as AgentModelOverrides
      : undefined;

    if (!agentModelsResult.success && body.agentModels !== undefined) {
      console.warn("[POST /api/swarm] Invalid agentModels — ignoring override:", agentModelsResult.error.issues);
    }

    // Resolve user's Ollama URL (for per-agent model overrides that use Ollama)
    const ollamaBaseUrl = await getOllamaUrlForUser(userId);

    // Start the swarm asynchronously — returns swarmTaskId immediately
    const swarmTaskId = await startSwarm(userId, goal, agentModels, ollamaBaseUrl);

    return Response.json({ swarmTaskId }, { status: 202 });
  } catch (err) {
    console.error("[POST /api/swarm]", err);
    return Response.json({ error: "Failed to start swarm" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tasks = await getSwarmTasksByUser(session.user.id);
    return Response.json({ tasks });
  } catch (err) {
    console.error("[GET /api/swarm]", err);
    return Response.json({ error: "Failed to fetch tasks" }, { status: 500 });
  }
}
