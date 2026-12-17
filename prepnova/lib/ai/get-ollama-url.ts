import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { env } from "@/lib/env";

export async function getOllamaUrlForUser(userId: string): Promise<string> {
  try {
    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
      columns: { ollamaBaseUrl: true },
    });
    return user?.ollamaBaseUrl ?? env.OLLAMA_BASE_URL;
  } catch {
    return env.OLLAMA_BASE_URL;
  }
}
