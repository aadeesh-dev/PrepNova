/**
 * GET /api/swarm/[id]/stream
 * Server-Sent Events endpoint for real-time swarm updates.
 *
 * Architecture:
 * - Client opens a persistent EventSource connection here
 * - Server polls Redis list (swarm:events:[id]) every 500ms for new events
 * - Falls back to DB polling every 3s if Redis is unavailable
 * - Auto-closes after task completion or 5-minute hard timeout
 * - Client auto-reconnects on disconnect (standard EventSource behavior)
 *
 * Key design: start() uses a while-loop (not recursive void) so the async
 * context stays alive in the Next.js runtime, keeping the HTTP body open.
 */

import { auth } from "@/auth";
import { consumeSwarmEvents } from "@/lib/ai/swarm/redis-bus";
import { getSwarmTask, getSwarmStatus } from "@/lib/ai/swarm/db-persistence";

export const maxDuration = 300; // 5 minutes max for SSE

const POLL_INTERVAL_MS = 800;
const DB_POLL_INTERVAL_MS = 3000;
const HARD_TIMEOUT_MS = 5 * 60 * 1000;

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    // Return an SSE-formatted error so the client's EventSource onmessage
    // handler receives it and can stop gracefully. A plain 401 status causes
    // EventSource.onerror to fire with no body access, leading to infinite retries.
    const body = [
      `data: ${JSON.stringify({ event: "auth_error", message: "Session expired. Please refresh the page." })}\n\n`,
      `data: ${JSON.stringify({ event: "done" })}\n\n`,
    ].join("");
    return new Response(body, {
      status: 200,
      headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
    });
  }

  const { id: swarmTaskId } = await params;

  const task = await getSwarmTask(swarmTaskId).catch(() => null);
  if (!task || task.userId !== session.user.id) {
    const body = [
      `data: ${JSON.stringify({ event: "not_found", message: "Swarm task not found." })}\n\n`,
      `data: ${JSON.stringify({ event: "done" })}\n\n`,
    ].join("");
    return new Response(body, {
      status: 200,
      headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
    });
  }

  // If already done, send one-shot response and close immediately
  if (task.status === "completed" || task.status === "failed") {
    const lines = [
      `data: ${JSON.stringify({ event: task.status, swarmTaskId, result: task.finalResult ?? "" })}\n\n`,
      `data: ${JSON.stringify({ event: "done" })}\n\n`,
    ].join("");
    return new Response(lines, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
        Connection: "keep-alive",
      },
    });
  }

  // Abort signal so we can break out of the while-loop on client disconnect
  const abort = new AbortController();

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: unknown) => {
        if (abort.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          // Controller already closed — will hit the abort check next iteration
          abort.abort();
        }
      };

      // ── Initial state sync ─────────────────────────────────────────────────
      send({ event: "init", swarmTaskId, status: task.status, steps: task.steps });

      // Replay past events so a reconnecting client catches up instantly
      let cursor = 0;
      try {
        const { events: past, newCursor } = await consumeSwarmEvents(swarmTaskId, 0);
        cursor = newCursor;
        for (const e of past) send(e);
      } catch {
        // Redis unavailable — will fall back to DB polling below
      }

      // ── Main while-loop — keeps start() awaited, stream stays open ─────────
      const startTime = Date.now();
      let lastDbPoll = Date.now();

      while (!abort.signal.aborted) {
        // Hard timeout
        if (Date.now() - startTime > HARD_TIMEOUT_MS) {
          send({ event: "timeout", message: "Swarm stream timed out after 5 minutes" });
          break;
        }

        // Wait before next poll
        await new Promise<void>((resolve) => {
          const t = setTimeout(resolve, POLL_INTERVAL_MS);
          abort.signal.addEventListener("abort", () => { clearTimeout(t); resolve(); }, { once: true });
        });

        if (abort.signal.aborted) break;

        try {
          // Redis event drain
          const { events, newCursor: nc } = await consumeSwarmEvents(swarmTaskId, cursor);
          cursor = nc;

          for (const event of events) {
            send(event);
            if (event.event === "completed" || event.event === "failed") {
              send({ event: "done" });
              abort.abort();
              break;
            }
          }

          // DB fallback / heartbeat every 3 seconds
          if (!abort.signal.aborted && Date.now() - lastDbPoll > DB_POLL_INTERVAL_MS) {
            lastDbPoll = Date.now();
            const status = await getSwarmStatus(swarmTaskId);
            if (status === "completed" || status === "failed") {
              send({ event: status, swarmTaskId });
              send({ event: "done" });
              abort.abort();
            } else {
              // Send a heartbeat comment to keep the TCP connection alive
              // SSE comment lines (': ...') are invisible to onmessage handlers
              try {
                controller.enqueue(encoder.encode(`: heartbeat\n\n`));
              } catch { abort.abort(); }
            }
          }
        } catch (err) {
          console.error("[SSE] poll error:", err);
          // Don't abort on transient errors — just slow down polling
          await new Promise((r) => setTimeout(r, DB_POLL_INTERVAL_MS));
        }
      }

      // Clean close
      try { controller.close(); } catch { /* already closed */ }
    },

    cancel() {
      // Client disconnected (browser navigated away, tab closed etc.)
      console.log(`[SSE] Client disconnected from swarm ${swarmTaskId}`);
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
