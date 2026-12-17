"use server";

import { db } from "@/lib/db";
import { chatFolders, conversations } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";

// Issue D: Zod schemas for folder mutations.
// createFolder/updateFolder take raw strings with no length or format validation,
// allowing e.g. name="" or name="<very long string>".  Server Actions are public
// HTTP endpoints; any authenticated client can POST arbitrary values.
const folderNameSchema = z
  .string()
  .min(1, "Folder name cannot be empty")
  .max(100, "Folder name must be under 100 characters");

const folderColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{3,8}$/, "Color must be a valid hex color (e.g. #3b82f6)");

// Create new folder
export async function createFolder(name: string, color: string = "#3b82f6") {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    // Issue D: Validate name and color before inserting
    const nameResult = folderNameSchema.safeParse(name);
    if (!nameResult.success) {
      return { success: false, error: nameResult.error.issues[0].message };
    }
    const colorResult = folderColorSchema.safeParse(color);
    if (!colorResult.success) {
      return { success: false, error: colorResult.error.issues[0].message };
    }

    const [folder] = await db
      .insert(chatFolders)
      .values({
        userId: session.user.id,
        name: nameResult.data,
        color: colorResult.data,
      })
      .returning();

    revalidatePath("/dashboard/chat");
    return { success: true, folder };
  } catch (error) {
    console.error("Error creating folder:", error);
    return { success: false, error: "Failed to create folder" };
  }
}

// Update folder
export async function updateFolder(folderId: string, data: { name?: string; color?: string }) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    await db
      .update(chatFolders)
      .set(data)
      .where(
        and(
          eq(chatFolders.id, folderId),
          eq(chatFolders.userId, session.user.id)
        )
      );

    revalidatePath("/dashboard/chat");
    return { success: true };
  } catch (error) {
    console.error("Error updating folder:", error);
    return { success: false, error: "Failed to update folder" };
  }
}

// Delete folder
export async function deleteFolder(folderId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    // Remove folder reference from conversations
    await db
      .update(conversations)
      .set({ folderId: null })
      .where(eq(conversations.folderId, folderId));

    // Delete folder
    await db
      .delete(chatFolders)
      .where(
        and(
          eq(chatFolders.id, folderId),
          eq(chatFolders.userId, session.user.id)
        )
      );

    revalidatePath("/dashboard/chat");
    return { success: true };
  } catch (error) {
    console.error("Error deleting folder:", error);
    return { success: false, error: "Failed to delete folder" };
  }
}

// Move conversation to folder
export async function moveToFolder(conversationId: string, folderId: string | null) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    await db
      .update(conversations)
      .set({ folderId })
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.userId, session.user.id)
        )
      );

    revalidatePath("/dashboard/chat");
    return { success: true };
  } catch (error) {
    console.error("Error moving conversation:", error);
    return { success: false, error: "Failed to move conversation" };
  }
}

// Pin/unpin conversation
export async function togglePinConversation(conversationId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    // Get current pin status
    const conversation = await db.query.conversations.findFirst({
      where: and(
        eq(conversations.id, conversationId),
        eq(conversations.userId, session.user.id)
      ),
    });

    if (!conversation) {
      return { success: false, error: "Conversation not found" };
    }

    // Toggle pin
    await db
      .update(conversations)
      .set({ isPinned: !conversation.isPinned })
      .where(eq(conversations.id, conversationId));

    revalidatePath("/dashboard/chat");
    return { success: true, isPinned: !conversation.isPinned };
  } catch (error) {
    console.error("Error toggling pin:", error);
    return { success: false, error: "Failed to toggle pin" };
  }
}

// Get user's folders
export async function getUserFolders() {
  try {
    const session = await auth();
    if (!session?.user?.id) return [];

    const folders = await db.query.chatFolders.findMany({
      where: eq(chatFolders.userId, session.user.id),
    });

    return folders;
  } catch (error) {
    console.error("Error fetching folders:", error);
    return [];
  }
}
