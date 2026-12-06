import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { getResults } from "@/lib/data";
import { GATE_COOKIE, gateCookieOptions, gateValid, gateValue } from "@/lib/gate";
import { fail, json } from "@/lib/http";
import { isOpen } from "@/lib/status";

// Leaderboard totals. Everyone sees them once voting closes; before that, only voters.
export async function GET(req: Request) {
  let results;
  try {
    results = await getResults();
  } catch {
    return fail(503, "unavailable", "results are reloading. trying again..");
  }

  if (!isOpen(results.status) && results.status !== "loading") {
    return json(results, { headers: { "cache-control": "public, s-maxage=5, stale-while-revalidate=10" } });
  }

  const session = await getSession(req);
  if (!session) return fail(401, "unauthenticated", "sign in and vote to see the live board.");

  const store = await cookies();
  if (!gateValid(session.userId, store.get(GATE_COOKIE)?.value)) {
    // First visit from this device: one lookup, then the signed cookie takes over.
    const { data, error } = await session.db.from("votes").select("id").eq("user_id", session.userId).maybeSingle();
    if (error) return fail(503, "unavailable", "results are reloading. trying again..");
    if (!data) return fail(403, "not_voted", "vote first, then the board unlocks.");
    store.set(GATE_COOKIE, gateValue(session.userId), gateCookieOptions);
  }
  return json(results, { headers: { "cache-control": "private, no-store" } });
}
