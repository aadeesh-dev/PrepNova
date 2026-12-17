import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { authenticators } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userAuthenticators = await db
      .select({
        id: authenticators.id,
        deviceName: authenticators.deviceName,
        credentialDeviceType: authenticators.credentialDeviceType,
        credentialBackedUp: authenticators.credentialBackedUp,
        createdAt: authenticators.createdAt,
        lastUsedAt: authenticators.lastUsedAt,
      })
      .from(authenticators)
      .where(eq(authenticators.userId, session.user.id))
      .orderBy(authenticators.createdAt);

    return NextResponse.json({ authenticators: userAuthenticators });
  } catch (error) {
    console.error("Error fetching authenticators:", error);
    return NextResponse.json({ error: "Failed to fetch authenticators" }, { status: 500 });
  }
}
