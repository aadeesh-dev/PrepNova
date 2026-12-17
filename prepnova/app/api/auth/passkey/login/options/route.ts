import { NextRequest, NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { db } from "@/lib/db";
import { authenticators } from "@/lib/db/schema";
import { setChallenge } from "@/lib/challenge-store";

const rpID = process.env.NEXT_PUBLIC_RP_ID || "localhost";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email } = body;

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    const allAuthenticators = await db
      .select({
        credentialID: authenticators.credentialID,
        transports: authenticators.transports,
      })
      .from(authenticators);

    if (allAuthenticators.length === 0) {
      return NextResponse.json({ error: "No passkeys found" }, { status: 404 });
    }

    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: "required",
      allowCredentials: allAuthenticators.map((auth) => ({
        id: auth.credentialID,
        transports: auth.transports ? JSON.parse(auth.transports) : undefined,
      })),
    });

    await setChallenge(options.challenge, email);
    return NextResponse.json(options);
  } catch (error) {
    console.error("Error generating authentication options:", error);
    return NextResponse.json(
      { error: "Failed to generate authentication options" },
      { status: 500 }
    );
  }
}
