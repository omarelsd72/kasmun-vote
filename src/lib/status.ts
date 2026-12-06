import type { Settings, Status } from "./types";

/** Mirrors public.voting_is_open() in the database, plus the "rebooting" warning. */
export function votingStatus(s: Settings | null, now = Date.now()): Status {
  if (!s) return "offline";
  const opens = s.opens_at ? Date.parse(s.opens_at) : null;
  const closes = s.closes_at ? Date.parse(s.closes_at) : null;
  if (s.mode === "force_closed") return "offline";
  if (s.mode === "auto") {
    if (opens !== null && now < opens) return "loading";
    if (closes !== null && now >= closes) return "offline";
  }
  if (closes !== null && closes - now <= s.rebooting_hours * 3_600_000 && closes > now) return "rebooting";
  return "online";
}

export const isOpen = (st: Status) => st === "online" || st === "rebooting";

/** Fraction of the voting window elapsed, 0..1 (for the boot bar). */
export function windowProgress(s: Settings | null, now = Date.now()): number {
  if (!s?.opens_at || !s?.closes_at) return 0;
  const a = Date.parse(s.opens_at);
  const b = Date.parse(s.closes_at);
  if (b <= a) return 0;
  return Math.min(1, Math.max(0, (now - a) / (b - a)));
}

export function countdownParts(ms: number) {
  const t = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(t / 86400), h: Math.floor((t % 86400) / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 };
}

export const STATUS_COPY: Record<Status, string> = {
  online: "voting is open",
  loading: "voting opens soon",
  rebooting: "deadline close",
  offline: "voting closed",
};
