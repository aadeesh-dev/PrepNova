import "server-only";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { auth } from "@/auth";
import { headers } from "next/headers";
import { logger } from "@/lib/logger";

const redis =
  process.env.UPSTASH_REDIS_REST_URL &&
  process.env.UPSTASH_REDIS_REST_TOKEN &&
  process.env.LOAD_TESTING !== "true"
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

export interface WithRateLimitOptions {
  prefix: string;
  capacity?: number;
  tokens?: number;
  interval?: `${number} ${"s" | "m" | "h" | "d"}`;
  failClosed?: boolean;
}

export interface RateLimitExceededError {
  readonly _type: "RateLimitExceeded";
  readonly error: "Too many requests";
  readonly message: string;
  readonly retryAfter: number;
  readonly status: 429;
}

export function isRateLimitError(
  value: unknown
): value is RateLimitExceededError {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as RateLimitExceededError)._type === "RateLimitExceeded"
  );
}

const limiterCache = new Map<string, Ratelimit>();

function getLimiter(
  prefix: string,
  capacity: number,
  tokens: number,
  interval: `${number} ${"s" | "m" | "h" | "d"}`
): Ratelimit | null {
  if (!redis) return null;

  const cacheKey = `${prefix}:${capacity}:${tokens}:${interval}`;
  if (!limiterCache.has(cacheKey)) {
    limiterCache.set(
      cacheKey,
      new Ratelimit({
        redis,
        limiter: Ratelimit.tokenBucket(tokens, interval, capacity),
        analytics: true,
        prefix: `tb:${prefix}`,
      })
    );
  }
  return limiterCache.get(cacheKey)!;
}

async function deriveKey(): Promise<string> {
  try {
    const session = await auth();
    if (session?.user?.id) {
      return `user:${session.user.id}`;
    }
  } catch {
    // ignore outside request lifecycle
  }

  try {
    const reqHeaders = await headers();
    const forwarded = reqHeaders.get("x-forwarded-for");
    if (forwarded) {
      return `ip:${forwarded.split(",")[0].trim()}`;
    }
    const realIp = reqHeaders.get("x-real-ip");
    if (realIp) return `ip:${realIp}`;
  } catch {
    // ignore
  }

  return "anonymous";
}

export async function withRateLimit<T>(
  action: () => Promise<T>,
  options: WithRateLimitOptions
): Promise<T | RateLimitExceededError> {
  const {
    prefix,
    capacity = 10,
    tokens = 10,
    interval = "10 s",
    failClosed = false,
  } = options;

  const limiter = getLimiter(prefix, capacity, tokens, interval);
  if (!limiter) {
    return action();
  }

  const key = await deriveKey();

  try {
    const { success, reset } = await limiter.limit(key);
    if (!success) {
      const retryAfter = Math.max(0, Math.ceil((reset - Date.now()) / 1000));
      return {
        _type: "RateLimitExceeded",
        error: "Too many requests",
        message: `Rate limit exceeded. Please wait ${retryAfter} second${retryAfter === 1 ? "" : "s"} before retrying.`,
        retryAfter,
        status: 429,
      } satisfies RateLimitExceededError;
    }

    return action();
  } catch (error) {
    if (failClosed) {
      logger.error(`[withRateLimit] Redis failure on failClosed "${prefix}"`, error, { key });
      return {
        _type: "RateLimitExceeded",
        error: "Too many requests",
        message: "Service temporarily unavailable. Please try again later.",
        retryAfter: 60,
        status: 429,
      } satisfies RateLimitExceededError;
    }
    return action();
  }
}
