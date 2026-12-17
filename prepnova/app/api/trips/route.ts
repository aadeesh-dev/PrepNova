import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { savedTrips } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

// GET /api/trips — list user's saved trips
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const trips = await db
    .select()
    .from(savedTrips)
    .where(eq(savedTrips.userId, session.user.id))
    .orderBy(desc(savedTrips.createdAt));

  return NextResponse.json(trips);
}

// POST /api/trips — save a new trip
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { name, themeId, waypoints, totalKm, optimised } = body;

  if (!name?.trim() || !themeId || !Array.isArray(waypoints) || waypoints.length < 2) {
    return NextResponse.json({ error: "Invalid trip data" }, { status: 400 });
  }

  const [trip] = await db
    .insert(savedTrips)
    .values({
      userId: session.user.id,
      name: name.trim(),
      themeId,
      waypoints,
      totalKm: totalKm ? String(totalKm) : null,
      optimised: !!optimised,
    })
    .returning();

  return NextResponse.json(trip, { status: 201 });
}
