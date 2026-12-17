/**
 * Redis Event Bus for Swarm Real-time Communication
 *
 * Publishes SwarmEvents to Upstash Redis key-value store.
 * The SSE route reads these events via polling or subscribe (using list/rpush).
 *
 * Architecture note: We use a Redis List (RPUSH/LRANGE/LTRIM) pattern
 * instead of Pub/Sub because Upstash's HTTP REST API doesn't support
 * persistent Pub/Sub connections. The SSE endpoint polls this list and
 * deletes consumed events.
 *
 * Scale: Multiple serverless function instances can all push events to
 * the same Redis list, and the SSE endpoint reads a consistent stream.
 */

import { Redis } from "@upstash/redis";
import type { SwarmEvent } from "./types";

const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    })
  : null;

// In-memory fallback for local dev without Redis
const inMemoryQueues = new Map<string, SwarmEvent[]>();

/**
 * Publish an event to the swarm's event queue.
 * The SSE endpoint subscribes to this queue.
 */
export async function publishSwarmEvent(
  swarmTaskId: string,
  event: SwarmEvent
): Promise<void> {
  const key = swarmEventKey(swarmTaskId);
  const payload = JSON.stringify(event);

  if (!redis) {
    // In-memory fallback
    if (!inMemoryQueues.has(key)) {
      inMemoryQueues.set(key, []);
    }
    inMemoryQueues.get(key)!.push(event);
    return;
  }

  try {
    // RPUSH appends to list — O(1) operation
    await redis.rpush(key, payload);
    // Keep list bounded to last 100 events (swarm won't have more than ~20)
    await redis.ltrim(key, -100, -1);
    // Set TTL: events expire after 2 hours (swarm sessions are short-lived)
    await redis.expire(key, 7200);
  } catch (err) {
    console.error("[redis-bus] publish failed:", err);
    // Silently fail — the SSE endpoint will fall back to DB polling
  }
}

/**
 * Consume pending events for a swarm from a given cursor position.
 * Returns events after the cursor index and the new cursor.
 * This is called by the SSE endpoint every 500ms.
 */
export async function consumeSwarmEvents(
  swarmTaskId: string,
  fromIndex: number
): Promise<{ events: SwarmEvent[]; newCursor: number }> {
  const key = swarmEventKey(swarmTaskId);

  if (!redis) {
    // In-memory fallback
    const queue = inMemoryQueues.get(key) ?? [];
    const slice = queue.slice(fromIndex);
    return { events: slice, newCursor: fromIndex + slice.length };
  }

  try {
    // LRANGE is O(S+N) where S is start index — efficient for small lists
    const raw = await redis.lrange(key, fromIndex, -1);
    const events: SwarmEvent[] = raw.map((r) => {
      try {
        return typeof r === "string" ? JSON.parse(r) : r as SwarmEvent;
      } catch {
        return null;
      }
    }).filter(Boolean) as SwarmEvent[];

    return { events, newCursor: fromIndex + events.length };
  } catch (err) {
    console.error("[redis-bus] consume failed:", err);
    return { events: [], newCursor: fromIndex };
  }
}

/**
 * Clean up event queue after swarm completes (house-keeping).
 */
export async function clearSwarmEvents(swarmTaskId: string): Promise<void> {
  const key = swarmEventKey(swarmTaskId);
  if (!redis) {
    inMemoryQueues.delete(key);
    return;
  }
  try {
    await redis.del(key);
  } catch (err) {
    console.error("[redis-bus] clear failed:", err);
  }
}

function swarmEventKey(swarmTaskId: string): string {
  return `swarm:events:${swarmTaskId}`;
}
