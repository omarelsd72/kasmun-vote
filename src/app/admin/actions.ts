"use server";
import { refresh, updateTag } from "next/cache";
import { getAdmin } from "@/lib/auth";
import { TAGS } from "@/lib/data";
import { supabaseAdmin } from "@/lib/supabase/server";
import { committeeSchema, firstError, flagSchema, settingsSchema } from "@/lib/validation";
import { z } from "zod";

export type ActionResult = { ok: boolean; message: string } | null;

async function admin() {
  const a = await getAdmin(); // re-checked on every action, on the server
  if (!a) throw new Error("not allowed");
  return { a, db: supabaseAdmin() };
}

async function log(db: ReturnType<typeof supabaseAdmin>, email: string, action: string, target: string | null, details: Record<string, unknown> = {}) {
  await db.from("admin_log").insert({ admin_email: email, action, target, details });
}

const id = z.uuid();

export async function saveCommittee(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { a, db } = await admin();
  const parsed = committeeSchema.safeParse({
    acronym: form.get("acronym"),
    full_name: form.get("full_name"),
    description: form.get("description") ?? "",
    icon: form.get("icon"),
    hidden: form.get("hidden") === "on",
  });
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const existing = form.get("id");
  if (existing) {
    if (!id.safeParse(existing).success) return { ok: false, message: "bad id" };
    const { error } = await db.from("committees").update(parsed.data).eq("id", existing);
    if (error) return { ok: false, message: error.code === "23505" ? "that acronym is taken" : error.message };
    await log(db, a.email, "committee.update", parsed.data.acronym, parsed.data);
  } else {
    const { data: last } = await db.from("committees").select("position").order("position", { ascending: false }).limit(1).maybeSingle();
    const { error } = await db.from("committees").insert({ ...parsed.data, position: (last?.position ?? 0) + 1 });
    if (error) return { ok: false, message: error.code === "23505" ? "that acronym is taken" : error.message };
    await log(db, a.email, "committee.create", parsed.data.acronym, parsed.data);
  }
  updateTag(TAGS.committees);
  return { ok: true, message: "saved" };
}

export async function toggleHidden(form: FormData) {
  const { a, db } = await admin();
  const cid = id.parse(form.get("id"));
  const hidden = form.get("hidden") === "true";
  const { data } = await db.from("committees").update({ hidden }).eq("id", cid).select("acronym").maybeSingle();
  await log(db, a.email, hidden ? "committee.hide" : "committee.show", data?.acronym ?? cid);
  updateTag(TAGS.committees);
}

export async function moveCommittee(form: FormData) {
  const { a, db } = await admin();
  const cid = id.parse(form.get("id"));
  const dir = form.get("dir") === "up" ? "up" : "down";
  const { data: all } = await db.from("committees").select("id, acronym, position").order("position").order("acronym");
  if (!all) return;
  // normalise positions first, so swaps always work
  const needsFix = all.some((c, i) => c.position !== i + 1);
  if (needsFix) await Promise.all(all.map((c, i) => db.from("committees").update({ position: i + 1 }).eq("id", c.id)));
  const i = all.findIndex((c) => c.id === cid);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= all.length) return;
  await db.rpc("swap_committee_positions", { a: all[i].id, b: all[j].id });
  await log(db, a.email, "committee.move", all[i].acronym, { dir });
  updateTag(TAGS.committees);
}

export async function deleteCommittee(form: FormData) {
  const { a, db } = await admin();
  const cid = id.parse(form.get("id"));
  const { count } = await db.from("votes").select("id", { count: "exact", head: true }).eq("committee_id", cid);
  if (count) throw new Error("this committee has votes. hide it instead.");
  const { data } = await db.from("committees").delete().eq("id", cid).select("acronym").maybeSingle();
  await log(db, a.email, "committee.delete", data?.acronym ?? cid);
  updateTag(TAGS.committees);
}

export async function saveSettings(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { a, db } = await admin();
  const v = (k: string) => {
    const s = String(form.get(k) ?? "").trim();
    return s ? s : null;
  };
  const parsed = settingsSchema.safeParse({ opens_at: v("opens_at"), closes_at: v("closes_at"), mode: form.get("mode"), rebooting_hours: form.get("rebooting_hours") });
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const { error } = await db.from("settings").update(parsed.data).eq("id", 1);
  if (error) return { ok: false, message: error.message };
  await log(db, a.email, "settings.update", null, parsed.data);
  updateTag(TAGS.settings);
  return { ok: true, message: "saved" };
}

export async function setMode(form: FormData) {
  const { a, db } = await admin();
  const mode = z.enum(["auto", "force_open", "force_closed"]).parse(form.get("mode"));
  await db.from("settings").update({ mode }).eq("id", 1);
  await log(db, a.email, "settings.mode", null, { mode });
  updateTag(TAGS.settings);
}

export async function flagVote(form: FormData) {
  const { a, db } = await admin();
  const parsed = flagSchema.parse({ voteId: form.get("voteId"), reason: form.get("reason") ?? undefined });
  const flagged = form.get("flagged") === "true";
  await db.from("votes").update({ flagged, flag_reason: flagged ? parsed.reason || "suspicious" : null }).eq("id", parsed.voteId);
  await log(db, a.email, flagged ? "vote.flag" : "vote.unflag", parsed.voteId, { reason: parsed.reason ?? null });
  refresh();
}

export async function removeVote(form: FormData) {
  const { a, db } = await admin();
  const voteId = id.parse(form.get("voteId"));
  const { data } = await db.from("votes").select("committee_id, flagged, flag_reason, user_id").eq("id", voteId).maybeSingle();
  if (!data) return;
  await db.from("votes").delete().eq("id", voteId);
  await log(db, a.email, "vote.remove", voteId, data);
  refresh();
}
