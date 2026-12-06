import Link from "next/link";
import { flagVote, removeVote } from "@/app/admin/actions";
import { ConfirmButton } from "@/components/admin/ActionForm";
import { getAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

// Organiser-only, always per request: allowed to block instead of prerendering a shell.
export const instant = false;


const PAGE = 50;
type Row = {
  id: string;
  flagged: boolean;
  flag_reason: string | null;
  created_at: string;
  updated_at: string;
  committee: { acronym: string } | null;
  profile: { full_name: string; email: string | null; school: string; role: string } | null;
};

export default async function VotesAdmin({ searchParams }: PageProps<"/admin/votes">) {
  if (!(await getAdmin())) return null;
  const sp = await searchParams;
  const q = String(sp.q ?? "").replace(/[^\p{L}\p{N} @._'-]/gu, "").slice(0, 60);
  const only = sp.only === "flagged";
  const page = Math.max(0, Number(sp.page ?? 0) || 0);

  let query = supabaseAdmin()
    .from("votes")
    .select("id, flagged, flag_reason, created_at, updated_at, committee:committees(acronym), profile:profiles!inner(full_name, email, school, role)", { count: "exact" })
    .order("updated_at", { ascending: false })
    .range(page * PAGE, page * PAGE + PAGE - 1);
  if (only) query = query.eq("flagged", true);
  if (q) query = query.or(`full_name.ilike.%${q}%,school.ilike.%${q}%,email.ilike.%${q}%`, { referencedTable: "profiles" });
  const { data, count, error } = await query;
  if (error) return <p className="t-system text-gold">couldn&apos;t load votes: {error.message}</p>;
  const rows = (data ?? []) as unknown as Row[];
  const qs = (p: number) => `?${new URLSearchParams({ ...(q ? { q } : {}), ...(only ? { only: "flagged" } : {}), page: String(p) })}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="t-label text-sm text-gold">votes</h1>
        <p className="t-system mt-2 text-sm text-white/75">flagged votes stay stored but are not counted. removing deletes the vote; the person can vote again while voting is open.</p>
      </div>
      <form className="flex flex-wrap items-end gap-3" role="search">
        <label className="block min-w-[220px] flex-1">
          <span className="t-label mb-1 block text-[10px] text-white/80">search name or school</span>
          <input name="q" defaultValue={q} className="field" />
        </label>
        <label className="t-system flex min-h-[52px] items-center gap-2 text-sm">
          <input type="checkbox" name="only" value="flagged" defaultChecked={only} className="h-5 w-5 accent-[#ffc646]" /> flagged only
        </label>
        <button className="btn btn-ghost">filter</button>
      </form>
      <p className="t-system text-xs text-white/60">{count ?? 0} result(s)</p>
      {rows.length === 0 ? (
        <p className="t-system text-sm text-white/70">no votes match.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.id} className={`panel p-4 ${r.flagged ? "border-pink/70" : ""}`}>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="t-label text-xs text-gold">{r.committee?.acronym}</span>
                <span className="t-system t-keepcase text-sm text-white">{r.profile?.full_name}</span>
                <span className="t-system t-keepcase text-xs text-white/70">{r.profile?.email ?? "device sign-in"}</span>
                <span className="t-system t-keepcase text-xs text-white/70">{r.profile?.school}</span>
                <span className="t-system text-xs text-white/70">{r.profile?.role.replace("_", " ")}</span>
                <span className="t-system ml-auto text-xs text-white/50">{new Date(r.updated_at).toLocaleString()}</span>
              </div>
              {r.flagged && <p className="t-system mt-2 text-xs text-pink">flagged: {r.flag_reason}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <form action={flagVote} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="voteId" value={r.id} />
                  <input type="hidden" name="flagged" value={String(!r.flagged)} />
                  {!r.flagged && <input name="reason" placeholder="reason" maxLength={200} className="field !min-h-9 !w-48 !py-1 text-sm" />}
                  <button className="btn btn-ghost !min-h-9 !px-3 !text-[10px]">{r.flagged ? "unflag" : "flag"}</button>
                </form>
                <form action={removeVote}>
                  <input type="hidden" name="voteId" value={r.id} />
                  <ConfirmButton message="remove this vote? this cannot be undone." className="btn btn-ghost !min-h-9 !px-3 !text-[10px] text-pink">
                    remove
                  </ConfirmButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
      <nav className="flex gap-3" aria-label="pages">
        {page > 0 && <Link className="btn btn-ghost" href={qs(page - 1)}>previous</Link>}
        {(count ?? 0) > (page + 1) * PAGE && <Link className="btn btn-ghost" href={qs(page + 1)}>next</Link>}
      </nav>
    </div>
  );
}
