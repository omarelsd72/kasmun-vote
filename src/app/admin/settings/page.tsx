import { saveSettings, setMode } from "@/app/admin/actions";
import { getAdmin } from "@/lib/auth";
import { STATUS_COPY, votingStatus } from "@/lib/status";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { Settings } from "@/lib/types";
import { SettingsForm } from "./SettingsForm";

// Organiser-only, always per request: allowed to block instead of prerendering a shell.
export const instant = false;


export default async function SettingsAdmin() {
  if (!(await getAdmin())) return null;
  const { data, error } = await supabaseAdmin().from("settings").select("opens_at, closes_at, mode, rebooting_hours").eq("id", 1).maybeSingle();
  if (error || !data) return <p className="t-system text-gold">couldn&apos;t load settings: {error?.message}</p>;
  const s = data as Settings;
  return (
    <div className="space-y-8">
      <div>
        <h1 className="t-label text-sm text-gold">voting window</h1>
        <p className="t-system mt-2 text-sm text-white/80">right now: {STATUS_COPY[votingStatus(s)]} · mode: {s.mode.replace("_", " ")}</p>
      </div>
      <section className="panel p-5">
        <h2 className="t-label text-[11px] text-white/85">manual switch</h2>
        <p className="t-system mt-2 text-sm text-white/70">overrides the schedule until you switch back to auto.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {(
            [
              ["force_open", "open now"],
              ["force_closed", "close now"],
              ["auto", "follow schedule"],
            ] as const
          ).map(([mode, label]) => (
            <form key={mode} action={setMode}>
              <input type="hidden" name="mode" value={mode} />
              <button className={`btn ${s.mode === mode ? "btn-gold" : "btn-ghost"}`} aria-pressed={s.mode === mode}>
                {label}
              </button>
            </form>
          ))}
        </div>
      </section>
      <section className="panel p-5">
        <h2 className="t-label text-[11px] text-white/85">schedule</h2>
        <SettingsForm settings={s} action={saveSettings} />
      </section>
    </div>
  );
}
