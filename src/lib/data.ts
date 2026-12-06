import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { isSupabaseConfigured } from "@/lib/env";
import { supabaseAdmin, supabasePublic } from "@/lib/supabase/server";
import type { Committee, Results, Settings } from "@/lib/types";
import { votingStatus } from "@/lib/status";

export const TAGS = { committees: "committees", settings: "settings" } as const;

/** Admin placeholders like "[ADD FULL NAME]" are never shown to voters. */
export const publicText = (s: string) => (s.trim().startsWith("[ADD") ? "" : s);

const FALLBACK_SETTINGS: Settings = { opens_at: null, closes_at: null, mode: "force_closed", rebooting_hours: 24 };

/** Visible committees, cached and served as static content. Admin edits refresh the tag. */
export async function getCommittees(): Promise<Committee[]> {
  "use cache";
  cacheTag(TAGS.committees);
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  if (!isSupabaseConfigured()) return [];
  const { data, error } = await supabasePublic()
    .from("committees")
    .select("id, acronym, full_name, description, icon, position")
    .eq("hidden", false)
    .order("position", { ascending: true })
    .order("acronym", { ascending: true });
  if (error) throw new Error(`committees: ${error.message}`);
  return (data ?? []).map((c) => ({ ...c, full_name: publicText(c.full_name), description: publicText(c.description) }));
}

export async function getSettings(): Promise<Settings> {
  "use cache";
  cacheTag(TAGS.settings);
  cacheLife({ stale: 300, revalidate: 30, expire: 3600 });
  if (!isSupabaseConfigured()) return FALLBACK_SETTINGS;
  const { data, error } = await supabasePublic()
    .from("settings")
    .select("opens_at, closes_at, mode, rebooting_hours")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error(`settings: ${error.message}`);
  return data ?? FALLBACK_SETTINGS;
}

/** Uncached settings read, for the API (a vote must see the live window). */
export async function getSettingsLive(): Promise<Settings> {
  if (!isSupabaseConfigured()) return FALLBACK_SETTINGS;
  const { data } = await supabasePublic()
    .from("settings")
    .select("opens_at, closes_at, mode, rebooting_hours")
    .eq("id", 1)
    .maybeSingle();
  return data ?? FALLBACK_SETTINGS;
}

// ---------------------------------------------------------------------------
// Leaderboard: one aggregate query, shared by every visitor for 5 seconds.
// Concurrent requests during a refresh wait for the same promise (no stampede).
// ---------------------------------------------------------------------------
const RESULTS_TTL = 5_000;
let resultsCache: { at: number; data: Results } | null = null;
let inflight: Promise<Results> | null = null;

async function loadResults(): Promise<Results> {
  const db = supabaseAdmin();
  const [{ data, error }, settings] = await Promise.all([db.rpc("get_results"), getSettingsLive()]);
  if (error) throw new Error(`results: ${error.message}`);
  const rows = (data ?? []).map((r: { id: string; acronym: string; full_name: string; icon: string; votes: number | string }) => ({
    id: r.id,
    acronym: r.acronym,
    full_name: publicText(r.full_name),
    icon: r.icon,
    votes: Number(r.votes),
  }));
  const total = rows.reduce((n: number, r: { votes: number }) => n + r.votes, 0);
  return { rows, total, updatedAt: new Date().toISOString(), status: votingStatus(settings) };
}

export async function getResults(): Promise<Results> {
  const now = Date.now();
  if (resultsCache && now - resultsCache.at < RESULTS_TTL) return resultsCache.data;
  if (!inflight) {
    inflight = loadResults()
      .then((data) => {
        resultsCache = { at: Date.now(), data };
        return data;
      })
      .finally(() => {
        inflight = null;
      });
  }
  try {
    return await inflight;
  } catch (e) {
    if (resultsCache) return resultsCache.data; // serve the last good copy on a hiccup
    throw e;
  }
}
