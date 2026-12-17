import { NextRequest, NextResponse } from "next/server";
import { verifyRegistrationResponse } from "@simplewebauthn/server";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { auth } from "@/auth";
import { getChallenge, deleteChallenge } from "@/lib/challenge-store";
import { db } from "@/lib/db";
import { authenticators } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const rpID = process.env.NEXT_PUBLIC_RP_ID || "localhost";
const origin = process.env.NEXT_PUBLIC_ORIGIN || "http://localhost:3000";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await req.json();
    const { credential, deviceName } = body as {
      credential: RegistrationResponseJSON;
      deviceName?: string;
    };

    const clientDataJSON = JSON.parse(
      Buffer.from(credential.response.clientDataJSON, "base64").toString("utf-8")
    );
    const challenge = clientDataJSON.challenge;
    const expectedUserId = await getChallenge(challenge);

    if (!expectedUserId) {
      return NextResponse.json({ error: "Challenge not found or expired" }, { status: 400 });
    }

    if (expectedUserId !== userId) {
      await deleteChallenge(challenge);
      return NextResponse.json({ error: "Invalid challenge for this user" }, { status: 403 });
    }

    const verification = await verifyRegistrationResponse({
      response: credential,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
    });

    if (!verification.verified || !verification.registrationInfo) {
      await deleteChallenge(challenge);
      return NextResponse.json({ error: "Verification failed" }, { status: 400 });
    }

    const { credential: cred, credentialDeviceType, credentialBackedUp } =
      verification.registrationInfo;

    const existingCredential = await db
      .select()
      .from(authenticators)
      .where(eq(authenticators.credentialID, cred.id))
      .limit(1);

    if (existingCredential.length > 0) {
      await deleteChallenge(challenge);
      return NextResponse.json({ error: "This passkey is already registered" }, { status: 400 });
    }

    const [newAuthenticator] = await db
      .insert(authenticators)
      .values({
        userId,
        credentialID: cred.id,
        credentialPublicKey: Buffer.from(cred.publicKey).toString("base64"),
        counter: cred.counter,
        credentialDeviceType,
        credentialBackedUp,
        transports: JSON.stringify(credential.response.transports || []),
        deviceName: deviceName || `Passkey ${new Date().toLocaleDateString()}`,
      })
      .returning();

    await deleteChallenge(challenge);

    return NextResponse.json({
      verified: true,
      authenticator: {
        id: newAuthenticator.id,
        deviceName: newAuthenticator.deviceName,
        createdAt: newAuthenticator.createdAt,
      },
    });
  } catch (error) {
    console.error("Error verifying registration:", error);
    return NextResponse.json({ error: "Failed to verify registration" }, { status: 500 });
  }
}
