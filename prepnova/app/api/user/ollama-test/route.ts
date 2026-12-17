import { auth } from "@/auth";
import { getOllamaUrlForUser } from "@/lib/ai/get-ollama-url";
import { OllamaProvider } from "@/lib/ai/ollama";
import { connection } from "next/server";

export async function GET() {
  await connection();
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ollamaUrl = await getOllamaUrlForUser(session.user.id);
    const ollama = new OllamaProvider(ollamaUrl);

    const available = await ollama.isAvailable();
    if (!available) {
      return Response.json({
        available: false,
        url: ollamaUrl,
        error: `Cannot reach Ollama at ${ollamaUrl}. Make sure Ollama is running locally or via tunnel.`,
      });
    }

    const models = await ollama.listModels();
    return Response.json({
      available: true,
      url: ollamaUrl,
      modelCount: models.length,
      models: models.map((m) => m.name),
    });
  } catch (err) {
    console.error("[GET /api/user/ollama-test]", err);
    return Response.json({ error: "Failed to test connection" }, { status: 500 });
  }
}
