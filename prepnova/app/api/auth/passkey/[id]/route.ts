import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { authenticators } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const result = await db
      .delete(authenticators)
      .where(and(eq(authenticators.id, id), eq(authenticators.userId, session.user.id)))
      .returning();

    if (result.length === 0) {
      return NextResponse.json({ error: "Authenticator not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Passkey deleted successfully" });
  } catch (error) {
    console.error("Error deleting authenticator:", error);
    return NextResponse.json({ error: "Failed to delete passkey" }, { status: 500 });
  }
}
