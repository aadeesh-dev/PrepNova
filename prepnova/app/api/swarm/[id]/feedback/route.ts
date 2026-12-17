/**
 * POST /api/swarm/[id]/feedback
 * Submit user feedback while a swarm is paused.
 * The feedback is saved to DB and will be injected into
 * the next agent's context when the swarm resumes.
 */
import { auth } from "@/auth";
import { getSwarmTask, addFeedback, updateSwarmStatus } from "@/lib/ai/swarm/db-persistence";
import { publishSwarmEvent } from "@/lib/ai/swarm/redis-bus";

export async function POST(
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

    const body = await req.json();
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!message || message.length < 2) {
      return Response.json(
        { error: "Feedback message must be at least 2 characters." },
        { status: 400 }
      );
    }

    // Save feedback to DB (orchestrator will consume this on next step)
    await addFeedback(swarmTaskId, message);

    // Resume the swarm (set status back to 'running')
    await updateSwarmStatus(swarmTaskId, "running");
    await publishSwarmEvent(swarmTaskId, {
      event: "resumed",
      swarmTaskId,
      feedbackMessage: message,
    });

    return Response.json({ success: true, status: "running" });
  } catch (err) {
    console.error("[POST /api/swarm/[id]/feedback]", err);
    return Response.json({ error: "Failed to submit feedback" }, { status: 500 });
  }
}
