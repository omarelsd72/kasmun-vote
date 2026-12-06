import "server-only";

// In-memory sliding window, per server instance. It is the first line of defence;
// the database adds a per-account cooldown that holds across every instance.
// Limits are mainly per account, because a whole school can share one Wi-Fi IP.
type Bucket = { hits: number[] };
const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [k, b] of buckets) if (!b.hits.length || now - b.hits[b.hits.length - 1] > 600_000) buckets.delete(k);
  }
  const b = buckets.get(key) ?? { hits: [] };
  b.hits = b.hits.filter((t) => now - t < windowMs);
  if (b.hits.length >= limit) {
    buckets.set(key, b);
    return { ok: false as const, retryAfter: Math.ceil((windowMs - (now - b.hits[0])) / 1000) };
  }
  b.hits.push(now);
  buckets.set(key, b);
  return { ok: true as const };
}

export function clientIp(req: Request) {
  return (
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export const LIMITS = {
  votePerUser: { limit: 12, windowMs: 60_000 },
  profilePerUser: { limit: 10, windowMs: 60_000 },
  // Abuse ceiling only. A whole school on one Wi-Fi can create profiles and vote in
  // the same minute (the load test found 600/min too tight), so the real guard is per account.
  perIp: { limit: 3000, windowMs: 60_000 },
};
