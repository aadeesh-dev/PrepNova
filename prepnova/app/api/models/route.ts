import { NextResponse, connection } from "next/server";
import { OllamaProvider } from "@/lib/ai/ollama";
import { auth } from "@/auth";
import { getOllamaUrlForUser } from "@/lib/ai/get-ollama-url";
import { env } from "@/lib/env";

export interface ModelInfo {
  id: string;
  name: string;
  provider: 'gemini' | 'ollama';
  description: string;
  size?: string;
  available: boolean;
  supportsVision?: boolean;
  supportsDocuments?: boolean;
}

export async function GET() {
  await connection();
  try {
    const models: ModelInfo[] = [];

    // Gemini models (all support vision and documents)
    const geminiModels: ModelInfo[] = [
      {
        id: 'gemini-2.5-flash',
        name: 'Gemini 2.5 Flash',
        provider: 'gemini',
        description: 'Latest • Vision • PDFs',
        available: !!process.env.GOOGLE_GENERATIVE_AI_API_KEY,
        supportsVision: true,
        supportsDocuments: true,
      },
      {
        id: 'gemini-2.0-flash-lite',
        name: 'Gemini 2.0 Flash Lite',
        provider: 'gemini',
        description: 'Lightweight • Vision • PDFs',
        available: !!process.env.GOOGLE_GENERATIVE_AI_API_KEY,
        supportsVision: true,
        supportsDocuments: true,
      },
      {
        id: 'gemini-flash-latest',
        name: 'Gemini Flash (Latest)',
        provider: 'gemini',
        description: 'Stable • Vision • PDFs',
        available: !!process.env.GOOGLE_GENERATIVE_AI_API_KEY,
        supportsVision: true,
        supportsDocuments: true,
      },
    ];

    models.push(...geminiModels);

    // Ollama models — use per-user URL if authenticated, else server default
    try {
      const session = await auth().catch(() => null);
      const ollamaUrl = session?.user?.id
        ? await getOllamaUrlForUser(session.user.id)
        : env.OLLAMA_BASE_URL;
      const ollama = new OllamaProvider(ollamaUrl);

      
      const isAvailable = await ollama.isAvailable();
      console.log(`📊 Ollama available: ${isAvailable}`);

      if (isAvailable) {
        const ollamaModels = await ollama.listModels();
        console.log(`📋 Found ${ollamaModels.length} Ollama models:`, ollamaModels);
        
        const formattedOllamaModels: ModelInfo[] = ollamaModels.map(model => {
          // Check if model supports vision (llava models)
          const supportsVision = model.name.toLowerCase().includes('llava');
          
          return {
            id: model.name,
            name: model.name.split(':')[0].charAt(0).toUpperCase() + model.name.split(':')[0].slice(1),
            provider: 'ollama',
            description: `Local • ${model.size}${supportsVision ? ' • Vision' : ''}`,
            size: model.size,
            available: true,
            supportsVision,
            supportsDocuments: false, // Ollama doesn't support PDFs
          };
        });

        console.log('✅ Formatted Ollama models:', formattedOllamaModels);
        models.push(...formattedOllamaModels);
      }
    } catch (ollamaError) {
      console.error('❌ Ollama error:', ollamaError);
      // Ollama not running, skip local models
    }

    console.log(`📤 Returning ${models.length} total models`);
    return NextResponse.json({ models });
  } catch (error) {
    console.error("Error fetching models:", error);
    return NextResponse.json(
      { error: "Failed to fetch models" },
      { status: 500 }
    );
  }
}
