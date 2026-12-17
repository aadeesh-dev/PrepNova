import { NextRequest, NextResponse } from "next/server";
import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";
import { getChallenge, deleteChallenge } from "@/lib/challenge-store";
import { db } from "@/lib/db";
import { authenticators, users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { createHmac } from "crypto";

const rpID = process.env.NEXT_PUBLIC_RP_ID || "localhost";
const origin = process.env.NEXT_PUBLIC_ORIGIN || "http://localhost:3000";
const TOKEN_TTL_MS = 60_000;

function issuePasskeyToken(userId: string): string {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not configured");

  const expiry = Date.now() + TOKEN_TTL_MS;
  const payload = `${userId}.${expiry}`;
  const sig = createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { credential } = body as {
      credential: AuthenticationResponseJSON;
      email: string;
    };

    const clientDataJSON = JSON.parse(
      Buffer.from(credential.response.clientDataJSON, "base64").toString("utf-8")
    );
    const challenge = clientDataJSON.challenge;

    const expectedEmail = await getChallenge(challenge);
    if (!expectedEmail) {
      return NextResponse.json({ error: "Challenge not found or expired" }, { status: 400 });
    }

    const credentialID = credential.id;
    const [authenticator] = await db
      .select()
      .from(authenticators)
      .where(eq(authenticators.credentialID, credentialID))
      .limit(1);

    if (!authenticator) {
      await deleteChallenge(challenge);
      return NextResponse.json({ error: "Authenticator not found" }, { status: 404 });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, authenticator.userId))
      .limit(1);

    if (!user) {
      await deleteChallenge(challenge);
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const verification = await verifyAuthenticationResponse({
      response: credential,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: authenticator.credentialID,
        publicKey: new Uint8Array(Buffer.from(authenticator.credentialPublicKey, "base64")),
        counter: authenticator.counter,
      },
    });

    if (!verification.verified) {
      await deleteChallenge(challenge);
      return NextResponse.json({ error: "Verification failed" }, { status: 400 });
    }

    await db
      .update(authenticators)
      .set({
        counter: verification.authenticationInfo.newCounter,
        lastUsedAt: new Date(),
      })
      .where(eq(authenticators.id, authenticator.id));

    await deleteChallenge(challenge);

    const passkeyToken = issuePasskeyToken(user.id);

    return NextResponse.json({
      verified: true,
      passkeyToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
      },
    });
  } catch (error) {
    console.error("Passkey verification error:", error);
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}
