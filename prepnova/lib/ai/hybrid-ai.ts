/**
 * Hybrid AI Provider with Network-Resilient Fallback
 * 
 * This module provides a unified AI interface that:
 * 1. Attempts to use Gemini API (online) when available
 * 2. Automatically falls back to Ollama (offline) on network failures
 * 3. Handles timeouts, DNS errors, and API failures gracefully
 * 
 * Anti-pattern addressed: Network resilience for hybrid deployments
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { OllamaProvider } from './ollama';
import { env } from '../env';

export interface AIMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AIStreamOptions {
  prompt: string;
  history?: AIMessage[];
  model?: string;
}

export class HybridAIProvider {
  private geminiClient: GoogleGenerativeAI | null = null;
  private ollamaClient: OllamaProvider;
  private preferGemini: boolean;

  constructor() {
    // Initialize Gemini if API key is available
    const geminiKey = env.GEMINI_API_KEY;
    if (geminiKey) {
      this.geminiClient = new GoogleGenerativeAI(geminiKey);
      this.preferGemini = true;
      console.log('✅ Gemini API initialized (online mode)');
    } else {
      this.preferGemini = false;
      console.log('ℹ️  No Gemini API key - using Ollama only (offline mode)');
    }

    // Always initialize Ollama as fallback
    this.ollamaClient = new OllamaProvider(env.OLLAMA_BASE_URL);
    console.log(`✅ Ollama initialized at ${env.OLLAMA_BASE_URL}`);
  }

  /**
   * Generate AI response with automatic fallback
   * 
   * Flow:
   * 1. If Gemini available → try Gemini with 10s timeout
   * 2. On failure (network/timeout/DNS) → fallback to Ollama
   * 3. If Gemini not configured → use Ollama directly
   */
  async *generateStream(options: AIStreamOptions): AsyncGenerator<string> {
    const { prompt, history = [], model } = options;

    // Case 1: No Gemini API key → use Ollama directly
    if (!this.preferGemini || !this.geminiClient) {
      console.log('🔄 Using Ollama (no Gemini API key)');
      yield* this.generateWithOllama(prompt, history, model);
      return;
    }

    // Case 2: Try Gemini with timeout and fallback
    try {
      console.log('🌐 Attempting Gemini API...');
      yield* await this.generateWithGeminiTimeout(prompt, history, 10000);
      console.log('✅ Gemini API succeeded');
    } catch (error) {
      // Network-resilient fallback logic
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      // Check if error is network-related
      const isNetworkError = 
        errorMessage.includes('timeout') ||
        errorMessage.includes('ENOTFOUND') ||
        errorMessage.includes('ECONNREFUSED') ||
        errorMessage.includes('ETIMEDOUT') ||
        errorMessage.includes('network') ||
        errorMessage.includes('DNS') ||
        errorMessage.includes('fetch failed');

      if (isNetworkError) {
        console.warn(`⚠️  Gemini API failed (network): ${errorMessage}`);
        console.log('🔄 Falling back to Ollama...');
        
        // Yield a user-visible message about fallback
        yield '\n> ⚠️ Using offline AI (network unavailable)\n\n';
        
        // Fallback to Ollama
        yield* this.generateWithOllama(prompt, history, model);
      } else {
        // Non-network error (API error, rate limit, etc.)
        console.error(`❌ Gemini API error: ${errorMessage}`);
        throw error;
      }
    }
  }

  /**
   * Generate with Gemini API with timeout wrapper
   */
  private async generateWithGeminiTimeout(
    prompt: string,
    history: AIMessage[],
    timeoutMs: number
  ): Promise<AsyncGenerator<string>> {
    return Promise.race<AsyncGenerator<string>>([
      this.generateWithGemini(prompt, history),
      this.createTimeoutPromise(timeoutMs),
    ]);
  }

  /**
   * Generate with Gemini API
   */
  private async *generateWithGemini(
    prompt: string,
    history: AIMessage[]
  ): AsyncGenerator<string> {
    if (!this.geminiClient) {
      throw new Error('Gemini client not initialized');
    }

    const model = this.geminiClient.getGenerativeModel({ 
      model: 'gemini-1.5-flash' 
    });

    // Convert history to Gemini format
    const geminiHistory = history.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    }));

    const chat = model.startChat({
      history: geminiHistory,
    });

    const result = await chat.sendMessageStream(prompt);

    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        yield text;
      }
    }
  }

  /**
   * Generate with Ollama (offline fallback)
   */
  private async *generateWithOllama(
    prompt: string,
    history: AIMessage[],
    model?: string
  ): AsyncGenerator<string> {
    const ollamaModel = model || 'llama3.2:latest';
    
    yield* this.ollamaClient.generateStream(
      prompt,
      history,
      ollamaModel
    );
  }

  /**
   * Create a timeout promise that rejects after specified milliseconds
   */
  private createTimeoutPromise(ms: number): Promise<never> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Request timeout after ${ms}ms`));
      }, ms);
    });
  }

  /**
   * Check if Ollama is available (for health checks)
   */
  async isOllamaAvailable(): Promise<boolean> {
    return this.ollamaClient.isAvailable();
  }

  /**
   * Check if Gemini is configured
   */
  isGeminiConfigured(): boolean {
    return this.preferGemini && this.geminiClient !== null;
  }

  /**
   * Get current provider status
   */
  getStatus(): {
    geminiConfigured: boolean;
    ollamaAvailable: Promise<boolean>;
    mode: 'hybrid' | 'offline-only';
  } {
    return {
      geminiConfigured: this.isGeminiConfigured(),
      ollamaAvailable: this.isOllamaAvailable(),
      mode: this.isGeminiConfigured() ? 'hybrid' : 'offline-only',
    };
  }
}

// Singleton instance
let hybridAIInstance: HybridAIProvider | null = null;

/**
 * Get or create the global HybridAI instance
 */
export function getHybridAI(): HybridAIProvider {
  if (!hybridAIInstance) {
    hybridAIInstance = new HybridAIProvider();
  }
  return hybridAIInstance;
}
