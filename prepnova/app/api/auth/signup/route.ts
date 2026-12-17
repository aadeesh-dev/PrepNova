import { NextRequest, NextResponse } from "next/server";
import { createUser } from "@/lib/auth-helpers";
import { z } from "zod";
import { authLimiter, checkDistributedRateLimit } from "@/lib/rate-limit";

const signupSchema = z.object({
  email: z.string().email("Invalid email format"),
  password: z.string().min(8, "Password must be at least 8 characters long"),
  name: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const ip =
    req.headers?.get("x-forwarded-for")?.split(",")[0].trim() ??
    req.headers?.get("x-real-ip") ??
    "unknown";

  const { success } = await checkDistributedRateLimit(ip, authLimiter, { failClosed: true });
  if (!success) {
    return NextResponse.json(
      { error: "Too many signup attempts. Please try again later." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const result = signupSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.issues[0].message },
        { status: 400 }
      );
    }

    const email = result.data.email.trim().toLowerCase();
    const { password, name } = result.data;
    const user = await createUser(email, password, name);

    return NextResponse.json(
      {
        success: true,
        message: "User created successfully",
        userId: user.id,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "User with this email already exists") {
      return NextResponse.json(
        { error: "User with this email already exists" },
        { status: 409 }
      );
    }

    console.error("Signup error:", error);
    return NextResponse.json(
      { error: "An error occurred during signup" },
      { status: 500 }
    );
  }
}
