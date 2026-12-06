import { getAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

// CSV of every vote with voter details. Admins only; the download is logged.
const cell = (v: unknown) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET() {
  const admin = await getAdmin();
  if (!admin) return new Response("not allowed", { status: 403 });
  const db = supabaseAdmin();
  const out: string[] = [["vote_id", "committee", "full_name", "email", "school", "role", "flagged", "flag_reason", "created_at", "updated_at"].join(",")];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("votes")
      .select("id, flagged, flag_reason, created_at, updated_at, committee:committees(acronym), profile:profiles(full_name, email, school, role)")
      .order("created_at")
      .range(from, from + 999);
    if (error) return new Response(`export failed: ${error.message}`, { status: 500 });
    for (const r of (data ?? []) as unknown as {
      id: string; flagged: boolean; flag_reason: string | null; created_at: string; updated_at: string;
      committee: { acronym: string } | null; profile: { full_name: string; email: string; school: string; role: string } | null;
    }[]) {
      out.push([r.id, r.committee?.acronym, r.profile?.full_name, r.profile?.email, r.profile?.school, r.profile?.role, r.flagged, r.flag_reason, r.created_at, r.updated_at].map(cell).join(","));
    }
    if (!data || data.length < 1000) break;
  }
  await db.from("admin_log").insert({ admin_email: admin.email, action: "votes.export", target: null, details: { rows: out.length - 1 } });
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  return new Response("﻿" + out.join("\r\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="kasmun-votes-${stamp}.csv"`,
      "cache-control": "no-store",
    },
  });
}
