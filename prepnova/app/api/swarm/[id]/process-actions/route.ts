/**
 * POST /api/swarm/[id]/process-actions
 *
 * Server-side processor for cross-module action tags in swarm results.
 * Mirrors the chat route's MAP_ACTION and SCHEDULER_ACTION handling.
 *
 * Returns: { tripCards: TripCard[], schedulerEvents: SchedulerEvent[], cleanResult: string }
 */
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { savedTrips, schedulerTasks, agentSwarmTasks } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { geocodePlaces } from "@/lib/map/geocode";
import { nearestNeighborTSP, totalRouteKm } from "@/lib/map/tsp";

function parseDate(dateStr: string): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lower = dateStr.toLowerCase().trim();
  if (lower === "today") return new Date(today);
  if (lower === "tomorrow") { const d = new Date(today); d.setDate(d.getDate() + 1); return d; }

  const parsed = new Date(dateStr);
  if (isNaN(parsed.getTime())) return new Date(today);
  parsed.setHours(0, 0, 0, 0);

  // Roll past dates forward preserving day-of-week
  if (parsed < today) {
    const daysDiff = parsed.getDay() - today.getDay();
    const forward = ((daysDiff + 7) % 7) || 7;
    const fixed = new Date(today);
    fixed.setDate(today.getDate() + forward);
    return fixed;
  }
  return parsed;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: swarmTaskId } = await params;
  const body = await req.json();
  const { result } = body as { result: string };

  if (!result) {
    return NextResponse.json({ error: "No result provided" }, { status: 400 });
  }

  // Verify swarm exists AND belongs to the authenticated user (Issue 2 — IDOR fix).
  // Checking both id + userId in a single query prevents the 404 response from being
  // used as an oracle to enumerate other users' swarm IDs.
  const [task] = await db
    .select({ id: agentSwarmTasks.id })
    .from(agentSwarmTasks)
    .where(and(eq(agentSwarmTasks.id, swarmTaskId), eq(agentSwarmTasks.userId, session.user.id)))
    .limit(1);
  if (!task) {
    // Return 403 rather than 404 to avoid leaking whether the swarm ID exists at all
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let processedResult = result;
  const tripCards: Array<{
    tripId: string;
    name: string;
    stops: string[];
    km: number;
  }> = [];
  const schedulerEvents: Array<{ title: string; date: string; priority: string }> = [];

  // ── 1. Process MAP_ACTION tags (server-side geocode + TSP + DB insert) ────
  const mapActionRegex = /\[MAP_ACTION:PLAN_TRIP\|([^\]]*)\]/g;
  let mapMatch: RegExpExecArray | null;
  const mapTagRe = new RegExp(mapActionRegex.source, "g");

  while ((mapMatch = mapTagRe.exec(result)) !== null) {
    const paramsStr = mapMatch[1];
    const mapParams: Record<string, string> = {};
    paramsStr.split("|").forEach((p) => {
      const eqIdx = p.indexOf("=");
      if (eqIdx !== -1) mapParams[p.slice(0, eqIdx).trim()] = p.slice(eqIdx + 1).trim();
    });

    const tripName = mapParams.name || "AI Planned Trip";
    const locationList = (mapParams.locations || "")
      .split(",")
      .map((l) => l.trim())
      .filter(Boolean);

    if (locationList.length >= 2) {
      try {
        const waypoints = await geocodePlaces(locationList);
        if (waypoints.length >= 2) {
          const optimised = nearestNeighborTSP(waypoints);
          const km = totalRouteKm(optimised);

          const [savedTrip] = await db
            .insert(savedTrips)
            .values({
              userId: session.user!.id!,
              name: tripName,
              themeId: "generic",
              waypoints: optimised as unknown as Record<string, unknown>[],
              totalKm: String(Math.round(km)),
              optimised: true,
            })
            .returning();

          // Replace the MAP_ACTION tag with a TRIP_CARD tag
          const tripCardTag = `[TRIP_CARD:id=${savedTrip.id}|name=${tripName}|stops=${optimised.map((w) => w.label).join(",")}|km=${Math.round(km)}]`;
          processedResult = processedResult.replace(mapMatch[0], tripCardTag);

          tripCards.push({
            tripId: savedTrip.id,
            name: tripName,
            stops: optimised.map((w) => w.label),
            km: Math.round(km),
          });
        }
      } catch (err) {
        console.error("[swarm/process-actions] MAP_ACTION failed:", err);
        // Strip the failed tag so it doesn't render raw
        processedResult = processedResult.replace(mapMatch[0], "");
      }
    }
  }

  // ── 2. Process SCHEDULER_ACTION tags ────────────────────────────────────
  const schedTagRe =
    /\[SCHEDULER_ACTION:CREATE\|([^\]]*)\]/g;
  let schedMatch: RegExpExecArray | null;

  while ((schedMatch = schedTagRe.exec(result)) !== null) {
    const paramsStr = schedMatch[1];
    const params: Record<string, string> = {};
    paramsStr.split("|").forEach((p) => {
      const eqIdx = p.indexOf("=");
      if (eqIdx !== -1) params[p.slice(0, eqIdx).trim()] = p.slice(eqIdx + 1).trim();
    });

    const title = params.title;
    const dateStr = params.date;
    const priority = params.priority || "High";

    if (title && dateStr) {
      try {
        await db.insert(schedulerTasks).values({
          userId: session.user!.id!,
          title,
          description: "Created by AI Swarm",
          date: parseDate(dateStr),
          completed: false,
          priority,
          priorityColor: priority === "High" ? "#ef4444" : "#6b7280",
        });
        schedulerEvents.push({ title, date: dateStr, priority });
      } catch (err) {
        console.error("[swarm/process-actions] SCHEDULER_ACTION failed:", err);
      }
    }

    // Always strip the raw tag from output
    processedResult = processedResult.replace(schedMatch[0], "");
  }

  // Update the swarm task's stored result with the processed version.
  // Scope the UPDATE to userId as well, mirroring the SELECT guard above.
  await db
    .update(agentSwarmTasks)
    .set({ finalResult: processedResult })
    .where(and(eq(agentSwarmTasks.id, swarmTaskId), eq(agentSwarmTasks.userId, session.user.id)));

  return NextResponse.json({ tripCards, schedulerEvents, processedResult });
}
