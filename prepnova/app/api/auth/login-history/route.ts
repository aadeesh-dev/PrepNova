import { auth } from "@/auth";
import { db } from "@/lib/db";
import { loginHistory } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const history = await db
      .select()
      .from(loginHistory)
      .where(eq(loginHistory.userId, session.user.id))
      .orderBy(desc(loginHistory.loginTime))
      .limit(50);

    return NextResponse.json({ history });
  } catch (error) {
    console.error("Failed to fetch login history:", error);
    return NextResponse.json(
      { error: "Failed to fetch login history" },
      { status: 500 }
    );
  }
}
