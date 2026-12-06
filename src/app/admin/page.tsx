import { AutoRefresh } from "@/components/admin/AutoRefresh";
import { getAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";
import { ROLES } from "@/lib/types";

// Organiser-only, always per request: allowed to block instead of prerendering a shell.
export const instant = false;


export default async function AdminOverview() {
  if (!(await getAdmin())) return null; // pages are checked too, not only the layout
  const db = supabaseAdmin();
  const [committees, breakdown, flagged, profiles, settings] = await Promise.all([
    db.from("committees").select("id, acronym, full_name, hidden, position").order("position"),
    db.rpc("admin_breakdown"),
    db.from("votes").select("id", { count: "exact", head: true }).eq("flagged", true),
    db.from("profiles").select("id", { count: "exact", head: true }),
    db.from("settings").select("*").eq("id", 1).maybeSingle(),
  ]);
  if (committees.error || breakdown.error) return <p className="t-system text-gold">couldn&apos;t load results: {committees.error?.message ?? breakdown.error?.message}</p>;

  type B = { committee_id: string; role: string; school: string; votes: number };
  const rows = (breakdown.data ?? []) as B[];
  const total = rows.reduce((n, r) => n + Number(r.votes), 0);
  const byCommittee = new Map<string, number>();
  const byRole = new Map<string, Map<string, number>>();
  const bySchool = new Map<string, { name: string; total: number; per: Map<string, number> }>();
  for (const r of rows) {
    const n = Number(r.votes);
    byCommittee.set(r.committee_id, (byCommittee.get(r.committee_id) ?? 0) + n);
    const rm = byRole.get(r.committee_id) ?? new Map();
    rm.set(r.role, (rm.get(r.role) ?? 0) + n);
    byRole.set(r.committee_id, rm);
    const key = r.school.toLowerCase();
    const s = bySchool.get(key) ?? { name: r.school, total: 0, per: new Map() };
    s.total += n;
    s.per.set(r.committee_id, (s.per.get(r.committee_id) ?? 0) + n);
    bySchool.set(key, s);
  }
  const list = (committees.data ?? []).map((c) => ({ ...c, votes: byCommittee.get(c.id) ?? 0 })).sort((a, b) => b.votes - a.votes || a.position - b.position);
  const acr = new Map(list.map((c) => [c.id, c.acronym]));
  const schools = [...bySchool.values()].sort((a, b) => b.total - a.total);
  const placeholders = list.filter((c) => !c.hidden && c.full_name.includes("[ADD"));

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-label text-sm text-gold">live results</h1>
          <AutoRefresh seconds={10} />
        </div>
        <a href="/api/admin/export" className="btn btn-ghost">
          export csv
        </a>
      </div>

      {placeholders.length > 0 && (
        <p role="alert" className="panel border-gold/70 p-4 t-system text-sm text-gold">
          {placeholders.length} visible committee(s) still have placeholder names: {placeholders.map((c) => c.acronym).join(", ")}. fill them in under committees.
        </p>
      )}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["counted votes", total],
          ["flagged", flagged.count ?? 0],
          ["profiles", profiles.count ?? 0],
          ["mode", settings.data?.mode ?? "?"],
        ].map(([k, v]) => (
          <div key={k as string} className="panel p-4">
            <dt className="t-label text-[10px] text-white/75">{k}</dt>
            <dd className="t-system mt-2 text-2xl font-semibold text-white">{v}</dd>
          </div>
        ))}
      </dl>

      <section>
        <h2 className="t-label mb-3 text-[11px] text-white/85">by committee and role</h2>
        <div className="overflow-x-auto rounded-xl border border-lilac/25">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-white/5">
              <tr className="t-label text-[10px] text-white/80">
                <th className="p-3">#</th>
                <th className="p-3">committee</th>
                <th className="p-3">votes</th>
                <th className="p-3">%</th>
                {ROLES.map((r) => (
                  <th key={r.value} className="p-3">{r.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="t-system">
              {list.map((c, i) => (
                <tr key={c.id} className="border-t border-lilac/15">
                  <td className="p-3 text-white/60">{i + 1}</td>
                  <td className="p-3">
                    <span className="text-white">{c.acronym.toLowerCase()}</span>
                    {c.hidden && <span className="ml-2 text-xs text-white/50">(hidden)</span>}
                  </td>
                  <td className="p-3 font-semibold text-gold">{c.votes}</td>
                  <td className="p-3">{total ? ((c.votes / total) * 100).toFixed(1) : "0.0"}</td>
                  {ROLES.map((r) => (
                    <td key={r.value} className="p-3 text-white/80">{byRole.get(c.id)?.get(r.value) ?? 0}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="t-label mb-3 text-[11px] text-white/85">by school</h2>
        {schools.length === 0 ? (
          <p className="t-system text-sm text-white/70">no votes yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-lilac/25">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-white/5">
                <tr className="t-label text-[10px] text-white/80">
                  <th className="p-3">school</th>
                  <th className="p-3">votes</th>
                  <th className="p-3">top picks</th>
                </tr>
              </thead>
              <tbody className="t-system">
                {schools.map((s) => (
                  <tr key={s.name} className="border-t border-lilac/15">
                    <td className="t-keepcase p-3">{s.name}</td>
                    <td className="p-3 font-semibold text-gold">{s.total}</td>
                    <td className="p-3 text-white/80">
                      {[...s.per.entries()]
                        .sort((a, b) => b[1] - a[1])
                        .slice(0, 3)
                        .map(([cid, n]) => `${acr.get(cid)?.toLowerCase() ?? "?"} ${n}`)
                        .join(" · ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
