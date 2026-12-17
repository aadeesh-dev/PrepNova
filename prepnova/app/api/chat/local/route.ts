import { OllamaProvider } from "@/lib/ai/ollama";
import { getOllamaUrlForUser } from "@/lib/ai/get-ollama-url";
import { auth } from "@/auth";

/**
 * Node.js Runtime Local Chat Route for Ollama.
 *
 * Runs on standard Node.js serverless/container environment to allow
 * local network loopbacks (e.g. localhost:11434, Docker network bridges, LAN IPs).
 */
export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return new Response("Unauthorized", { status: 401 });
    }

    const body = await req.json();
    const { messages: newMessages, model } = body;

    const lastMessage = newMessages?.[newMessages.length - 1];
    const userPrompt = lastMessage?.content || "";

    const ollamaUrl = await getOllamaUrlForUser(session.user.id);
    const ollama = new OllamaProvider(ollamaUrl);
    const selectedModel = model || "llama3.2:3b";

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of ollama.generateStream(userPrompt, [], selectedModel)) {
            controller.enqueue(encoder.encode(chunk));
          }
        } catch (ollamaErr) {
          console.error("Local Ollama stream failure:", ollamaErr);
          controller.enqueue(
            encoder.encode(
              "\n\n[Ollama connection failed. Ensure Ollama is running and model is downloaded.]"
            )
          );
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
    console.error("Local chat route error:", error);
    return new Response("Internal Server Error in Local chat route", { status: 500 });
  }
}
