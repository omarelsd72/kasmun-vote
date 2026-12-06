"use client";
import { useState } from "react";
import type { ActionResult } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/ActionForm";
import type { Settings } from "@/lib/types";

// datetime-local works in the admin's own timezone; we send exact ISO timestamps.
const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
};
const toIso = (local: string) => (local ? new Date(local).toISOString() : "");

export function SettingsForm({ settings, action }: { settings: Settings; action: (p: ActionResult, f: FormData) => Promise<ActionResult> }) {
  const [opens, setOpens] = useState(toLocal(settings.opens_at));
  const [closes, setCloses] = useState(toLocal(settings.closes_at));
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <ActionForm action={action} className="mt-4 grid gap-4 sm:grid-cols-2">
      <label className="block">
        <span className="t-label mb-1 block text-[10px] text-white/80">opens</span>
        <input type="datetime-local" value={opens} onChange={(e) => setOpens(e.target.value)} className="field" />
        <input type="hidden" name="opens_at" value={toIso(opens)} />
      </label>
      <label className="block">
        <span className="t-label mb-1 block text-[10px] text-white/80">closes</span>
        <input type="datetime-local" value={closes} onChange={(e) => setCloses(e.target.value)} className="field" />
        <input type="hidden" name="closes_at" value={toIso(closes)} />
      </label>
      <label className="block">
        <span className="t-label mb-1 block text-[10px] text-white/80">mode</span>
        <select name="mode" defaultValue={settings.mode} className="field">
          <option value="auto">auto (follow schedule)</option>
          <option value="force_open">forced open</option>
          <option value="force_closed">forced closed</option>
        </select>
      </label>
      <label className="block">
        <span className="t-label mb-1 block text-[10px] text-white/80">&quot;rebooting&quot; warning, hours before close</span>
        <input type="number" name="rebooting_hours" min={0} max={720} defaultValue={settings.rebooting_hours} className="field" />
      </label>
      <p className="t-system text-xs text-white/60 sm:col-span-2">times are in your timezone ({tz}). leave a field empty for no limit.</p>
    </ActionForm>
  );
}
