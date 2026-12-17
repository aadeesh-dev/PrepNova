import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { messages, conversations, messageAttachments } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

/**
 * Async Chat Message Persistence Route.
 *
 * Saves user and assistant messages, updates conversation title/metadata,
 * and records attachments without blocking the Edge streaming channel.
 */
export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { conversationId, userContent, assistantContent, attachments } = body;

    if (!conversationId) {
      return NextResponse.json({ error: "Missing conversationId" }, { status: 400 });
    }

    const userId = session.user.id;

    // Verify or insert conversation
    const existing = await db.query.conversations.findFirst({
      where: eq(conversations.id, conversationId),
    });

    if (existing && existing.userId !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!existing) {
      await db.insert(conversations).values({
        id: conversationId,
        userId,
        title: (userContent || "New Conversation").substring(0, 50),
      });
    } else {
      await db
        .update(conversations)
        .set({ updatedAt: new Date() })
        .where(eq(conversations.id, conversationId));
    }

    // Persist user message if provided
    if (userContent) {
      const userMsgId = crypto.randomUUID();
      await db.insert(messages).values({
        id: userMsgId,
        conversationId,
        role: "user",
        content: userContent,
      });

      if (attachments && Array.isArray(attachments)) {
        await Promise.all(
          attachments.map((att: { fileName: string; fileType: string; mimeType: string; fileSize: number; fileUrl: string }) =>
            db.insert(messageAttachments).values({
              id: crypto.randomUUID(),
              messageId: userMsgId,
              fileName: att.fileName,
              fileType: att.fileType,
              mimeType: att.mimeType,
              fileSize: att.fileSize,
              fileUrl: att.fileUrl,
            })
          )
        );
      }
    }

    // Persist assistant message if provided
    if (assistantContent) {
      await db.insert(messages).values({
        id: crypto.randomUUID(),
        conversationId,
        role: "assistant",
        content: assistantContent,
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Save chat error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
