import { db } from "./db";
import { users } from "./db/schema";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

export async function createUser(email: string, password: string, name?: string) {
  const existingUser = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existingUser.length > 0) {
    throw new Error("User with this email already exists");
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const [newUser] = await db
    .insert(users)
    .values({
      email,
      password: hashedPassword,
      name: name || email.split("@")[0],
      emailVerified: new Date(),
    })
    .returning();

  return newUser;
}
