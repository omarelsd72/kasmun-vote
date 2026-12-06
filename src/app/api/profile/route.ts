import { getSession } from "@/lib/auth";
import { fail, json, readJson, sameOrigin } from "@/lib/http";
import { clientIp, LIMITS, rateLimit } from "@/lib/ratelimit";
import { firstError, profileSchema } from "@/lib/validation";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "forbidden", "request blocked.");
  const ip = rateLimit(`ip:${clientIp(req)}`, LIMITS.perIp.limit, LIMITS.perIp.windowMs);
  if (!ip.ok) return fail(429, "rate_limited", "lots of traffic from your network. try again shortly.", { retryAfter: ip.retryAfter });

  const session = await getSession(req);
  if (!session) return fail(401, "unauthenticated", "sign in first.");

  const rl = rateLimit(`profile:${session.userId}`, LIMITS.profilePerUser.limit, LIMITS.profilePerUser.windowMs);
  if (!rl.ok) return fail(429, "rate_limited", "slow down a little, then try again.", { retryAfter: rl.retryAfter });

  let body: unknown;
  try {
    body = await readJson(req);
  } catch {
    return fail(400, "bad_request", "that didn't look right. try again.");
  }
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) return fail(422, "invalid", firstError(parsed.error));

  // id from the session. Voters sign in per device, so there is usually no email.
  const { error } = await session.db
    .from("profiles")
    .upsert({ id: session.userId, email: session.email || null, ...parsed.data }, { onConflict: "id" });
  if (error) return fail(503, "unavailable", "we couldn't save that. your answers are still here, try again.");
  return json({ ok: true });
}
