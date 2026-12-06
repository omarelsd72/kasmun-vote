import { getAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

// Organiser-only, always per request: allowed to block instead of prerendering a shell.
export const instant = false;


export default async function LogAdmin() {
  if (!(await getAdmin())) return null;
  const { data, error } = await supabaseAdmin().from("admin_log").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) return <p className="t-system text-gold">couldn&apos;t load the log: {error.message}</p>;
  return (
    <div className="space-y-6">
      <h1 className="t-label text-sm text-gold">admin log</h1>
      {!data?.length ? (
        <p className="t-system text-sm text-white/70">no admin actions yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-lilac/25">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-white/5">
              <tr className="t-label text-[10px] text-white/80">
                <th className="p-3">when</th>
                <th className="p-3">who</th>
                <th className="p-3">action</th>
                <th className="p-3">target</th>
                <th className="p-3">details</th>
              </tr>
            </thead>
            <tbody className="t-system t-keepcase">
              {data.map((r) => (
                <tr key={r.id} className="border-t border-lilac/15 align-top">
                  <td className="whitespace-nowrap p-3 text-white/70">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="p-3">{r.admin_email}</td>
                  <td className="p-3 text-gold">{r.action}</td>
                  <td className="p-3">{r.target}</td>
                  <td className="max-w-[320px] break-words p-3 text-xs text-white/65">{JSON.stringify(r.details)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
