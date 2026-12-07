import redis from "./redis";

/**
 * Cache-aside pattern: return cached value if present, otherwise call fetcher,
 * store the result, and return it. Falls back to the fetcher if Redis is
 * unavailable so a Redis outage never breaks a request.
 */
export async function getCached<T>(
  key: string,
  ttl: number,
  fetcher: () => Promise<T>
): Promise<T> {
  try {
    const cached = await redis.get(key);
    if (cached !== null) {
      return JSON.parse(cached) as T;
    }
  } catch {
    // Redis unavailable — fall through to fetcher
  }

  const data = await fetcher();

  try {
    await redis.setEx(key, ttl, JSON.stringify(data));
  } catch {
    // Best-effort write; don't block the caller
  }

  return data;
}

/** Delete all keys matching a glob pattern. */
export async function invalidateCache(pattern: string): Promise<void> {
  try {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(keys);
    }
  } catch {
    // Best-effort invalidation
  }
}
