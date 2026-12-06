import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { GATE_COOKIE, gateCookieOptions, gateValue } from "@/lib/gate";
import { fail, json, readJson, sameOrigin } from "@/lib/http";
import { clientIp, LIMITS, rateLimit } from "@/lib/ratelimit";
import { firstError, voteSchema } from "@/lib/validation";

const ERRORS: Record<string, [number, string]> = {
  voting_closed: [409, "voting is closed right now."],
  committee_unavailable: [409, "that committee isn't on the list anymore. pick another."],
  profile_missing: [409, "finish your profile first."],
  rate_limited: [429, "you just changed your vote. wait a few seconds."],
  unauthenticated: [401, "sign in first."],
};

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "forbidden", "request blocked.");
  const ip = rateLimit(`ip:${clientIp(req)}`, LIMITS.perIp.limit, LIMITS.perIp.windowMs);
  if (!ip.ok) return fail(429, "rate_limited", "lots of traffic from your network. retrying..", { retryAfter: ip.retryAfter });

  const session = await getSession(req);
  if (!session) return fail(401, "unauthenticated", "sign in first.");

  const rl = rateLimit(`vote:${session.userId}`, LIMITS.votePerUser.limit, LIMITS.votePerUser.windowMs);
  if (!rl.ok) return fail(429, "rate_limited", "slow down a little, then try again.", { retryAfter: rl.retryAfter });

  let body: unknown;
  try {
    body = await readJson(req, 512);
  } catch {
    return fail(400, "bad_request", "that didn't look right. try again.");
  }
  const parsed = voteSchema.safeParse(body);
  if (!parsed.success) return fail(422, "invalid", firstError(parsed.error));

  // One atomic upsert in the database; the voter is auth.uid() from the JWT.
  const { data, error } = await session.db.rpc("cast_vote", { p_committee_id: parsed.data.committeeId });
  if (error) {
    const known = ERRORS[error.hint ?? ""];
    if (known) return fail(known[0], error.hint!, known[1]);
    if (error.code === "23503") return fail(409, "committee_unavailable", ERRORS.committee_unavailable[1]);
    return fail(503, "unavailable", "the system is busy. retrying..");
  }
  const row = Array.isArray(data) ? data[0] : data;

  (await cookies()).set(GATE_COOKIE, gateValue(session.userId), gateCookieOptions);
  return json({ ok: true, committeeId: row?.committee_id ?? parsed.data.committeeId, changed: Boolean(row?.changed) });
}
