import { GoogleGenerativeAI } from "@google/generative-ai";
import { auth } from "@/auth";

/**
 * Fast Chat Streaming Route.
 *
 * Dedicated lightweight route for Gemini model streaming with low TTFB.
 * Bypasses heavy multi-step synchronous database transactions during streaming.
 */
export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return new Response("Unauthorized", { status: 401 });
    }

    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!apiKey) {
      return new Response("GOOGLE_GENERATIVE_AI_API_KEY is not configured", {
        status: 500,
      });
    }

    const body = await req.json();
    const { messages: newMessages, model, attachments } = body;

    const lastMessage = newMessages?.[newMessages.length - 1];
    const userPrompt = lastMessage?.content || "";

    const genAI = new GoogleGenerativeAI(apiKey);
    const geminiModel = genAI.getGenerativeModel({
      model: model || "gemini-2.5-flash",
    });

    const encoder = new TextEncoder();

    // Handle multimodal attachments on Edge if present
    const imageAttachments =
      attachments?.filter((a: { fileType: string }) => a.fileType === "image") || [];

    if (imageAttachments.length > 0) {
      const parts: Array<
        { text: string } | { inlineData: { data: string; mimeType: string } }
      > = [{ text: userPrompt }];

      for (const img of imageAttachments) {
        if (img.fileUrl?.includes(",")) {
          parts.push({
            inlineData: {
              data: img.fileUrl.split(",")[1],
              mimeType: img.mimeType,
            },
          });
        }
      }

      const result = await geminiModel.generateContentStream({
        contents: [{ role: "user", parts }],
      });

      const stream = new ReadableStream({
        async start(controller) {
          try {
            for await (const chunk of result.stream) {
              const text = chunk.text();
              controller.enqueue(encoder.encode(text));
            }
          } catch (streamErr) {
            console.error("Edge stream iteration error:", streamErr);
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache",
          "X-Accel-Buffering": "no",
        },
      });
    }

    // Standard streaming text
    const result = await geminiModel.generateContentStream(userPrompt);

    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of result.stream) {
            const text = chunk.text();
            controller.enqueue(encoder.encode(text));
          }
        } catch (streamErr) {
          console.error("Edge stream error:", streamErr);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    console.error("Edge chat stream failure:", error);
    return new Response("Internal Server Error in Edge stream", { status: 500 });
  }
}
