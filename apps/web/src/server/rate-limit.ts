import { headers } from "next/headers";

/**
 * Sliding-window rate limiting (Phase 11 hardening).
 *
 * In-memory and per-instance: on serverless this bounds abuse per
 * warm instance rather than globally — the production upgrade path
 * is a shared store (e.g. Upstash Redis) behind the same interface.
 * Keys are namespaced per surface ("login:", "ai:", …) and usually
 * combine the client IP with an account identifier.
 */

const buckets = new Map<string, number[]>();

/** Pure check: records the hit when allowed. Exported for tests. */
export function checkRateLimit(
  store: Map<string, number[]>,
  key: string,
  now: number,
  limit: number,
  windowMs: number,
): boolean {
  const hits = (store.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    store.set(key, hits);
    return false;
  }
  hits.push(now);
  store.set(key, hits);
  return true;
}

/** True when the caller is within the limit for `key`. */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  // The e2e harness drives dozens of logins/orders from one IP and
  // one set of demo accounts; it opts out explicitly via env (the
  // Playwright webServer sets RATE_LIMIT_DISABLED=1, like the mock
  // payment provider). Production never sets it.
  if (process.env.RATE_LIMIT_DISABLED === "1") return true;
  // Opportunistic cleanup so the map cannot grow without bound.
  if (buckets.size > 5000) buckets.clear();
  return checkRateLimit(buckets, key, Date.now(), limit, windowMs);
}

/** Best-effort client IP from the proxy headers (Vercel sets x-forwarded-for). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return h.get("x-real-ip") ?? "unknown";
}
