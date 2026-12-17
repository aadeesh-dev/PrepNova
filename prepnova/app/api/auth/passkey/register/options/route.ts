import { NextResponse } from "next/server";
import { generateRegistrationOptions } from "@simplewebauthn/server";
import { auth } from "@/auth";
import { setChallenge } from "@/lib/challenge-store";

const rpName = "PrepNova";
const rpID = process.env.NEXT_PUBLIC_RP_ID || "localhost";

export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const userEmail = session.user.email || "";
    const userName = session.user.name || userEmail.split("@")[0];

    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userID: new TextEncoder().encode(userId),
      userName: userEmail,
      userDisplayName: userName,
      authenticatorSelection: {
        userVerification: "required",
        residentKey: "preferred",
        authenticatorAttachment: "platform",
      },
      attestationType: "none",
    });

    await setChallenge(options.challenge, userId);
    return NextResponse.json(options);
  } catch (error) {
    console.error("Error generating registration options:", error);
    return NextResponse.json(
      { error: "Failed to generate registration options" },
      { status: 500 }
    );
  }
}
