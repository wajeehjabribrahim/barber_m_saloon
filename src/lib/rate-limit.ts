// Fixed-window limiter kept in memory. Good enough for a single server instance;
// use a shared store (or the host's firewall rules) if deployed serverless.
const hits = new Map<string, { count: number; resetAt: number }>();

export const forget = (key: string) => void hits.delete(key);

export function allow(key: string, limit = 60, windowMs = 60_000, now = Date.now()): boolean {
  if (hits.size > 5000) for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
  const e = hits.get(key);
  if (!e || e.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  e.count++;
  return e.count <= limit;
}
