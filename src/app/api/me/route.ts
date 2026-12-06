import { getSession } from "@/lib/auth";
import { getSettingsLive } from "@/lib/data";
import { fail, json } from "@/lib/http";
import type { Me } from "@/lib/types";

// Who am I, my profile, my vote and the live voting window. Never cached.
export async function GET(req: Request) {
  const session = await getSession(req);
  const settings = await getSettingsLive();
  if (!session) return json({ signedIn: false, profile: null, vote: null, settings } satisfies Me);

  const [p, v] = await Promise.all([
    session.db.from("profiles").select("full_name, school, role, email").eq("id", session.userId).maybeSingle(),
    session.db.from("votes").select("committee_id, updated_at").eq("user_id", session.userId).maybeSingle(),
  ]);
  if (p.error || v.error) return fail(503, "unavailable", "we couldn't load your details. try again in a moment.");
  return json({ signedIn: true, email: session.email ?? undefined, profile: p.data, vote: v.data, settings } satisfies Me);
}
