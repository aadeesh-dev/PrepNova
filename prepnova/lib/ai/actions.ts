"use server";

import { db } from "@/lib/db";
import { conversations, messages, messageAttachments } from "@/lib/db/schema";
import { eq, desc, asc } from "drizzle-orm";
import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { auth } from "@/auth";
import { notFound } from "next/navigation";

async function verifyConversationAccess(conversationId: string) {
  const session = await auth();

  // Security: Use notFound() for ALL failure paths — including unauthenticated access.
  // Throwing a distinct Error("Unauthorized") here would create a side-channel: an
  // attacker probing conversation IDs could distinguish between
  //   • "this ID doesn't exist"  → 404 from notFound()
  //   • "this ID exists but I'm not logged in" → different response code/shape
  // By using notFound() uniformly, every failure looks identical to the caller.
  if (!session?.user?.id) {
    notFound();
  }

  const conversation = await db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
  });

  // Security: notFound() for both missing-resource AND wrong-owner to prevent
  // enumeration of valid conversation IDs owned by other users.
  if (!conversation || conversation.userId !== session.user.id) {
    notFound();
  }

  return conversation;
}

export async function getConversations(userId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  if (userId !== session.user.id) {
    throw new Error("Unauthorized");
  }

  return await db.query.conversations.findMany({
    where: eq(conversations.userId, userId),
    orderBy: [desc(conversations.updatedAt)],
  });
}

export async function getMessages(conversationId: string) {
  await verifyConversationAccess(conversationId);

  const msgs = await db.query.messages.findMany({
    where: eq(messages.conversationId, conversationId),
    orderBy: [asc(messages.createdAt)],
    with: {
      attachments: true,
    },
  });
  return msgs;
}

export async function deleteConversation(id: string) {
  await verifyConversationAccess(id);
  await db.delete(conversations).where(eq(conversations.id, id));
}

export async function updateConversationSummary(
  conversationId: string,
  summary: string
) {
  await verifyConversationAccess(conversationId);
  await db
    .update(conversations)
    .set({ summary, updatedAt: new Date() })
    .where(eq(conversations.id, conversationId));
}

export async function generateConversationSummary(conversationId: string) {
  try {
    await verifyConversationAccess(conversationId);

    // Get first few messages from conversation
    const msgs = await db.query.messages.findMany({
      where: eq(messages.conversationId, conversationId),
      orderBy: [asc(messages.createdAt)],
      limit: 4, // First 2 exchanges
    });

    if (msgs.length === 0) return;

    // Create prompt for summary generation
    const conversationText = msgs
      .map((m) => `${m.role}: ${m.content}`)
      .join("\n");

    const { text } = await generateText({
      model: google("gemini-2.5-flash"),
      prompt: `Based on this conversation, generate a concise title (max 50 characters) that captures the main topic. Return ONLY the title, nothing else:\n\n${conversationText}`,
    });

    const summary = text.trim().replace(/^["']|["']$/g, ""); // Remove quotes if any

    // Update conversation with summary
    await updateConversationSummary(conversationId, summary);

    return summary;
  } catch (error) {
    console.error("Error generating summary:", error);
    return null;
  }
}

export async function saveMessageAttachment(
  messageId: string,
  attachment: {
    fileName: string;
    fileType: string;
    mimeType: string;
    fileSize: number;
    fileUrl: string;
  }
) {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  const message = await db.query.messages.findFirst({
    where: eq(messages.id, messageId),
    with: {
      conversation: true,
    },
  });

  if (!message) {
    throw new Error("Message not found");
  }

  if (message.conversation.userId !== session.user.id) {
    throw new Error("Unauthorized");
  }

  await db.insert(messageAttachments).values({
    messageId,
    ...attachment,
  });
}
