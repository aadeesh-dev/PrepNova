"use server";

import { db } from "@/lib/db";
import { users, authenticators } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { auth } from "@/auth";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const updateProfileSchema = z.object({
  name: z
    .string()
    .min(1, "Name cannot be empty")
    .max(100, "Name must be less than 100 characters")
    .regex(/^[a-zA-Z\s'-]+$/, "Name can only contain letters, spaces, hyphens, and apostrophes")
    .transform((val) => val.trim())
    .optional(),
  email: z.string().email("Invalid email format").toLowerCase().max(255).optional(),
  image: z
    .string()
    .url("Invalid image URL")
    .startsWith("https://", "Image URL must use HTTPS")
    .max(2048)
    .optional(),
});

export async function updateProfile(rawData: unknown) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    const data = updateProfileSchema.parse(rawData);

    if (data.email && data.email !== session.user.email) {
      const existing = await db.query.users.findFirst({
        where: eq(users.email, data.email),
      });
      if (existing) {
        return { success: false, error: "Email already in use" };
      }
    }

    await db
      .update(users)
      .set({
        ...(data.name && { name: data.name }),
        ...(data.email && { email: data.email }),
        ...(data.image && { image: data.image }),
      })
      .where(eq(users.id, session.user.id));

    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || "Invalid input data" };
    }
    return { success: false, error: "Failed to update profile" };
  }
}

export async function changePassword(data: { currentPassword: string; newPassword: string }) {
  try {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Not authenticated" };

    const user = await db.query.users.findFirst({
      where: eq(users.id, session.user.id),
    });

    if (!user || !user.password) {
      return { success: false, error: "Password authentication not available" };
    }

    const isValid = await bcrypt.compare(data.currentPassword, user.password);
    if (!isValid) {
      return { success: false, error: "Current password is incorrect" };
    }

    const hashedPassword = await bcrypt.hash(data.newPassword, 10);
    await db.update(users).set({ password: hashedPassword }).where(eq(users.id, session.user.id));
    return { success: true };
  } catch {
    return { success: false, error: "Failed to change password" };
  }
}

export async function updatePreferences(data: {
  themePreference?: string;
  autoDarkMode?: boolean;
  accentColor?: string;
  ollamaBaseUrl?: string | null;
}) {
  try {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Not authenticated" };

    const updateData: {
      themePreference?: string;
      autoDarkMode?: boolean;
      accentColor?: string;
      ollamaBaseUrl?: string | null;
    } = {};

    if (data.themePreference) updateData.themePreference = data.themePreference;
    if (data.autoDarkMode !== undefined) updateData.autoDarkMode = data.autoDarkMode;
    if (data.accentColor) updateData.accentColor = data.accentColor;
    if (data.ollamaBaseUrl !== undefined) updateData.ollamaBaseUrl = data.ollamaBaseUrl;

    await db.update(users).set(updateData).where(eq(users.id, session.user.id));
    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch {
    return { success: false, error: "Failed to update preferences" };
  }
}

export async function saveOllamaUrl(rawUrl: string | null) {
  try {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Not authenticated" };

    let ollamaBaseUrl: string | null = null;
    if (rawUrl && rawUrl.trim()) {
      const trimmed = rawUrl.trim().replace(/\/+$/, "");
      if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
        return { success: false, error: "URL must start with http:// or https://" };
      }
      try {
        new URL(trimmed);
      } catch {
        return { success: false, error: "Invalid URL format" };
      }
      ollamaBaseUrl = trimmed;
    }

    await db.update(users).set({ ollamaBaseUrl }).where(eq(users.id, session.user.id));
    revalidatePath("/dashboard/settings");
    return { success: true, savedUrl: ollamaBaseUrl };
  } catch {
    return { success: false, error: "Failed to save Ollama URL" };
  }
}

export async function getUserAuthenticators() {
  try {
    const session = await auth();
    if (!session?.user?.id) return [];
    return db.query.authenticators.findMany({
      where: eq(authenticators.userId, session.user.id),
    });
  } catch {
    return [];
  }
}

export async function deleteAuthenticator(authenticatorId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Not authenticated" };

    await db
      .delete(authenticators)
      .where(and(eq(authenticators.id, authenticatorId), eq(authenticators.userId, session.user.id)));

    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch {
    return { success: false, error: "Failed to delete authenticator" };
  }
}

export async function deleteAccount(password: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Not authenticated" };

    const user = await db.query.users.findFirst({ where: eq(users.id, session.user.id) });
    if (!user) return { success: false, error: "User not found" };

    if (user.password) {
      const isValid = await bcrypt.compare(password, user.password);
      if (!isValid) return { success: false, error: "Password is incorrect" };
    }

    await db.delete(users).where(eq(users.id, session.user.id));
    return { success: true };
  } catch {
    return { success: false, error: "Failed to delete account" };
  }
}
