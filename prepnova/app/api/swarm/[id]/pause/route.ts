/**
 * PATCH /api/swarm/[id]/pause
 * Pause a running swarm task, or abort it entirely.
 *
 * Special case: if `reason === "__ABORT__"`, the task is immediately set to
 * "failed" regardless of its current status. This allows the abort panic button
 * to work even when the swarm is still in "pending" (planning) state.
 */
import { auth } from "@/auth";
import { getSwarmTask, updateSwarmStatus } from "@/lib/ai/swarm/db-persistence";
import { publishSwarmEvent } from "@/lib/ai/swarm/redis-bus";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: swarmTaskId } = await params;
    const task = await getSwarmTask(swarmTaskId);

    if (!task || task.userId !== session.user.id) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    let body: { reason?: string } = {};
    try { body = await req.json(); } catch { /* no body is fine */ }

    const reason = body.reason || "Paused by user";

    // ── Abort path: immediately mark as failed, no status guard ──────────────
    // Triggered by the "🛑 Abort Swarm" panic button in SwarmControlPanel.
    // The orchestrator's DB polling loop will see "failed" and throw,
    // terminating the fire-and-forget executeSwarm() coroutine naturally.
    if (reason === "__ABORT__") {
      const activeStatuses = ["pending", "running", "paused"];
      if (!activeStatuses.includes(task.status)) {
        return Response.json(
          { error: `Cannot abort a task with status '${task.status}'` },
          { status: 400 }
        );
      }
      await updateSwarmStatus(swarmTaskId, "failed", {
        pauseReason: "Aborted by user",
      });
      await publishSwarmEvent(swarmTaskId, {
        event: "failed",
        swarmTaskId,
        errorMessage: "Aborted by user",
      });
      return Response.json({ success: true, status: "failed" });
    }

    // ── Pause path: only allowed from "pending" or "running" ─────────────────
    if (task.status !== "running" && task.status !== "pending") {
      return Response.json(
        { error: `Cannot pause a task with status '${task.status}'` },
        { status: 400 }
      );
    }

    await updateSwarmStatus(swarmTaskId, "paused", { pauseReason: reason });
    await publishSwarmEvent(swarmTaskId, { event: "paused", swarmTaskId, reason });

    return Response.json({ success: true, status: "paused" });
  } catch (err) {
    console.error("[PATCH /api/swarm/[id]/pause]", err);
    return Response.json({ error: "Failed to pause swarm" }, { status: 500 });
  }
}
