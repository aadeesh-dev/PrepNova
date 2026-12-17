import { Redis } from "@upstash/redis";

const CHALLENGE_TTL_SECONDS = 5 * 60;
const KEY_PREFIX = "webauthn:challenge:";

const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

const memStore = new Map<string, { userId: string; timestamp: number }>();

if (!redis) {
  setInterval(() => {
    const fiveMinutesAgo = Date.now() - CHALLENGE_TTL_SECONDS * 1000;
    for (const [key, value] of memStore.entries()) {
      if (value.timestamp < fiveMinutesAgo) {
        memStore.delete(key);
      }
    }
  }, 60 * 1000);
}

export async function setChallenge(challenge: string, userId: string): Promise<void> {
  if (redis) {
    await redis.set(`${KEY_PREFIX}${challenge}`, userId, { ex: CHALLENGE_TTL_SECONDS });
  } else {
    memStore.set(challenge, { userId, timestamp: Date.now() });
  }
}

export async function getChallenge(challenge: string): Promise<string | undefined> {
  if (redis) {
    const userId = await redis.get<string>(`${KEY_PREFIX}${challenge}`);
    return userId ?? undefined;
  }

  const data = memStore.get(challenge);
  if (!data) return undefined;

  const fiveMinutesAgo = Date.now() - CHALLENGE_TTL_SECONDS * 1000;
  if (data.timestamp < fiveMinutesAgo) {
    memStore.delete(challenge);
    return undefined;
  }

  return data.userId;
}

export async function deleteChallenge(challenge: string): Promise<void> {
  if (redis) {
    await redis.del(`${KEY_PREFIX}${challenge}`);
  } else {
    memStore.delete(challenge);
  }
}
