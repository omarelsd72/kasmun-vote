import { deleteCommittee, moveCommittee, saveCommittee, toggleHidden } from "@/app/admin/actions";
import { ActionForm, ConfirmButton } from "@/components/admin/ActionForm";
import { PixelIcon } from "@/components/brand/PixelIcon";
import { getAdmin } from "@/lib/auth";
import { ICON_NAMES } from "@/lib/icons";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { Committee } from "@/lib/types";

// Organiser-only, always per request: allowed to block instead of prerendering a shell.
export const instant = false;


export default async function CommitteesAdmin() {
  if (!(await getAdmin())) return null;
  const { data, error } = await supabaseAdmin().from("committees").select("*").order("position").order("acronym");
  if (error) return <p className="t-system text-gold">couldn&apos;t load committees: {error.message}</p>;
  const list = (data ?? []) as Committee[];
  const visible = list.filter((c) => !c.hidden).length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="t-label text-sm text-gold">committees</h1>
        <p className="t-system mt-2 text-sm text-white/75">
          {list.length} total · {visible} visible to voters. hidden committees can&apos;t receive votes. changes reach the site within a minute.
        </p>
      </div>

      <ol className="space-y-3">
        {list.map((c, i) => (
          <li key={c.id} className={`panel p-4 ${c.hidden ? "opacity-70" : ""}`}>
            <div className="flex flex-wrap items-center gap-3">
              <PixelIcon name={c.icon} size={28} />
              <span className="t-system w-6 text-white/55">{i + 1}</span>
              <span className="t-label text-xs text-white">{c.acronym}</span>
              <span className="t-system t-keepcase min-w-0 flex-1 truncate text-sm text-white/75">{c.full_name}</span>
              {c.full_name.includes("[ADD") && <span className="t-system text-xs text-gold">placeholder</span>}
              {c.hidden && <span className="t-system text-xs text-white/60">hidden</span>}
              <div className="flex gap-1">
                <form action={moveCommittee}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="dir" value="up" />
                  <button className="btn btn-ghost !min-h-9 !px-3" disabled={i === 0} aria-label={`move ${c.acronym} up`}>↑</button>
                </form>
                <form action={moveCommittee}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="dir" value="down" />
                  <button className="btn btn-ghost !min-h-9 !px-3" disabled={i === list.length - 1} aria-label={`move ${c.acronym} down`}>↓</button>
                </form>
                <form action={toggleHidden}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="hidden" value={String(!c.hidden)} />
                  <button className="btn btn-ghost !min-h-9 !px-3 !text-[10px]">{c.hidden ? "show" : "hide"}</button>
                </form>
              </div>
            </div>
            <details className="mt-3">
              <summary className="t-system cursor-pointer text-sm text-white/80 hover:text-white">edit</summary>
              <CommitteeForm c={c} />
              <form action={deleteCommittee} className="mt-3">
                <input type="hidden" name="id" value={c.id} />
                <ConfirmButton message={`delete ${c.acronym}? only possible if it has no votes.`} className="t-system text-xs text-pink underline underline-offset-4">
                  delete committee
                </ConfirmButton>
              </form>
            </details>
          </li>
        ))}
      </ol>

      <section className="panel p-5">
        <h2 className="t-label text-[11px] text-gold">add a committee</h2>
        <CommitteeForm />
      </section>
    </div>
  );
}

function CommitteeForm({ c }: { c?: Committee }) {
  return (
    <ActionForm action={saveCommittee} className="mt-4 grid gap-4 sm:grid-cols-2">
      {c && <input type="hidden" name="id" value={c.id} />}
      <label className="block">
        <span className="t-label mb-1 block text-[10px] text-white/80">acronym</span>
        <input name="acronym" defaultValue={c?.acronym} required maxLength={8} className="field" />
      </label>
      <label className="block">
        <span className="t-label mb-1 block text-[10px] text-white/80">icon</span>
        <select name="icon" defaultValue={c?.icon ?? "committees"} className="field">
          {ICON_NAMES.map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
      </label>
      <label className="block sm:col-span-2">
        <span className="t-label mb-1 block text-[10px] text-white/80">full name</span>
        <input name="full_name" defaultValue={c?.full_name} required maxLength={120} className="field" />
      </label>
      <label className="block sm:col-span-2">
        <span className="t-label mb-1 block text-[10px] text-white/80">one-line description (max 160)</span>
        <input name="description" defaultValue={c?.description} maxLength={160} className="field" />
      </label>
      <label className="t-system flex items-center gap-3 text-sm">
        <input type="checkbox" name="hidden" defaultChecked={c?.hidden ?? true} className="h-5 w-5 accent-[#ffc646]" />
        hidden from voters
      </label>
    </ActionForm>
  );
}
