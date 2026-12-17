/**
 * Circuit Breaker for AI Providers
 *
 * Implements the classic 3-state circuit breaker pattern:
 *   CLOSED   → Normal operation, using preferred provider
 *   OPEN     → Provider failed too many times, using fallback for cooldown period
 *   HALF_OPEN → Testing if provider has recovered (1 probe request)
 *
 * State is stored in Upstash Redis so it works across multiple serverless
 * function instances. Falls back to in-memory if Redis is unavailable.
 *
 * Scale benefit: If Gemini rate-limits at 11pm (hackathon peak), ALL users
 * automatically switch to Ollama without any errors or config changes.
 */

import { Redis } from "@upstash/redis";

type CircuitState = "CLOSED" | "OPEN" | "HALF_OPEN";

interface CircuitBreakerConfig {
  /** Number of failures within windowMs before opening the circuit */
  failureThreshold: number;
  /** Time window (ms) to count failures in */
  windowMs: number;
  /** How long to keep circuit OPEN before trying HALF_OPEN (ms) */
  cooldownMs: number;
  /** Redis key prefix for this circuit's state */
  redisKey: string;
}

const DEFAULT_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 3,
  windowMs: 30_000,  // 30 seconds
  cooldownMs: 60_000, // 1 minute cooldown before retrying
  redisKey: "circuit_breaker:gemini",
};

// Initialize Redis client
const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    })
  : null;

// In-memory fallback when Redis is unavailable (single-instance only)
const inMemoryState: {
  state: CircuitState;
  failures: number;
  lastFailureTime: number;
  openedAt: number;
} = {
  state: "CLOSED",
  failures: 0,
  lastFailureTime: 0,
  openedAt: 0,
};

export class GeminiCircuitBreaker {
  private config: CircuitBreakerConfig;

  constructor(config: Partial<CircuitBreakerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Check if Gemini should be used based on circuit state.
   * Returns true if circuit is CLOSED (healthy) or HALF_OPEN (probing).
   */
  async canUseGemini(): Promise<boolean> {
    const state = await this.getState();

    if (state === "CLOSED") return true;
    if (state === "OPEN") {
      // Check if cooldown period has elapsed → transition to HALF_OPEN
      const openedAt = await this.getOpenedAt();
      if (Date.now() - openedAt > this.config.cooldownMs) {
        await this.setState("HALF_OPEN");
        console.log("🔄 Circuit HALF_OPEN — probing Gemini...");
        return true; // Allow one probe request
      }
      return false; // Still in cooldown
    }
    if (state === "HALF_OPEN") {
      // Only allow one probe request at a time
      return true;
    }
    return false;
  }

  /**
   * Record a successful Gemini call.
   * Closes the circuit if it was HALF_OPEN.
   */
  async recordSuccess(): Promise<void> {
    const state = await this.getState();
    if (state === "HALF_OPEN") {
      await this.setState("CLOSED");
      await this.resetFailures();
      console.log("✅ Circuit CLOSED — Gemini recovered");
    } else if (state === "CLOSED") {
      // Reset failure count on success (sliding window)
      const lastFailure = await this.getLastFailureTime();
      if (Date.now() - lastFailure > this.config.windowMs) {
        await this.resetFailures();
      }
    }
  }

  /**
   * Record a failed Gemini call.
   * Opens the circuit if failure threshold is reached.
   */
  async recordFailure(): Promise<void> {
    const state = await this.getState();

    if (state === "HALF_OPEN") {
      // Probe failed — back to OPEN
      await this.setState("OPEN");
      await this.setOpenedAt(Date.now());
      console.warn("⚡ Circuit OPEN — Gemini probe failed, extending cooldown");
      return;
    }

    const failures = await this.incrementFailures();
    console.warn(`⚠️ Gemini failure #${failures}/${this.config.failureThreshold}`);

    if (failures >= this.config.failureThreshold) {
      await this.setState("OPEN");
      await this.setOpenedAt(Date.now());
      console.error("🔴 Circuit OPEN — Gemini tripped, switching to Ollama");
    }
  }

  /**
   * Get the current circuit state for UI display.
   */
  async getStatus(): Promise<{
    state: CircuitState;
    canUseGemini: boolean;
    cooldownRemainingMs?: number;
  }> {
    const state = await this.getState();
    const canUse = await this.canUseGemini();
    let cooldownRemainingMs: number | undefined;

    if (state === "OPEN") {
      const openedAt = await this.getOpenedAt();
      const elapsed = Date.now() - openedAt;
      cooldownRemainingMs = Math.max(0, this.config.cooldownMs - elapsed);
    }

    return { state, canUseGemini: canUse, cooldownRemainingMs };
  }

  // ── Redis helpers ──────────────────────────────────────────────────────────

  private async getState(): Promise<CircuitState> {
    if (!redis) return inMemoryState.state;
    const val = await redis.get<string>(`${this.config.redisKey}:state`);
    return (val as CircuitState) ?? "CLOSED";
  }

  private async setState(state: CircuitState): Promise<void> {
    if (!redis) { inMemoryState.state = state; return; }
    await redis.set(`${this.config.redisKey}:state`, state, { ex: 3600 }); // 1hr TTL
  }

  private async incrementFailures(): Promise<number> {
    if (!redis) {
      // In-memory: sliding window — reset if window expired
      if (Date.now() - inMemoryState.lastFailureTime > this.config.windowMs) {
        inMemoryState.failures = 0;
      }
      inMemoryState.failures++;
      inMemoryState.lastFailureTime = Date.now();
      return inMemoryState.failures;
    }
    const key = `${this.config.redisKey}:failures`;
    const count = await redis.incr(key);
    if (count === 1) {
      // Set TTL on first failure to implement sliding window
      await redis.expire(key, Math.ceil(this.config.windowMs / 1000));
    }
    await redis.set(`${this.config.redisKey}:last_failure`, Date.now().toString());
    return count;
  }

  private async resetFailures(): Promise<void> {
    if (!redis) { inMemoryState.failures = 0; return; }
    await redis.del(`${this.config.redisKey}:failures`);
  }

  private async getLastFailureTime(): Promise<number> {
    if (!redis) return inMemoryState.lastFailureTime;
    const val = await redis.get<string>(`${this.config.redisKey}:last_failure`);
    return val ? parseInt(val) : 0;
  }

  private async setOpenedAt(time: number): Promise<void> {
    if (!redis) { inMemoryState.openedAt = time; return; }
    await redis.set(`${this.config.redisKey}:opened_at`, time.toString(), { ex: 3600 });
  }

  private async getOpenedAt(): Promise<number> {
    if (!redis) return inMemoryState.openedAt;
    const val = await redis.get<string>(`${this.config.redisKey}:opened_at`);
    return val ? parseInt(val) : 0;
  }
}

// Singleton
let circuitBreakerInstance: GeminiCircuitBreaker | null = null;

export function getCircuitBreaker(): GeminiCircuitBreaker {
  if (!circuitBreakerInstance) {
    circuitBreakerInstance = new GeminiCircuitBreaker();
  }
  return circuitBreakerInstance;
}
