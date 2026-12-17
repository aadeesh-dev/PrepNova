import { NextResponse } from "next/server";
import { generateText } from "ai";
import { google } from "@ai-sdk/google";
import { auth } from "@/auth";

export async function POST(req: Request) {
  // Issue 6: Auth guard — this endpoint calls Google Gemini and consumes API quota.
  // Without authentication anyone can trigger unlimited AI calls.
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const { glosses } = await req.json();

    if (!Array.isArray(glosses) || glosses.length === 0) {
      return NextResponse.json({ sentence: "" });
    }

    // Use Gemini Flash for extremely rapid, cheap grammar correction
    const { text } = await generateText({
      model: google("gemini-2.5-flash"),
      system: `You are an expert ASL (American Sign Language) to English translator. 
Given an array of ASL glosses (the literal sequence of signs detected), reconstruct a natural, grammatically correct English sentence. 
Do not add arbitrary information. Keep the meaning exact. Only output the polished sentence, no other commentary.`,
      prompt: `Translate this ASL sequence into standard English: [${glosses.join(", ")}]`,
    });

    return NextResponse.json({ sentence: text.trim() });
  } catch (error) {
    console.error("[ASL Translate API] Error:", error);
    return NextResponse.json(
      { error: "Failed to translate", sentence: "(Fallback Error)" },
      { status: 500 }
    );
  }
}
