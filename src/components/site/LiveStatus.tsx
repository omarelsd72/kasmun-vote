"use client";
import { BootBar } from "@/components/brand/BootBar";
import { StatusChip } from "@/components/brand/StatusChip";
import { countdownParts, votingStatus, windowProgress } from "@/lib/status";
import type { Settings } from "@/lib/types";
import { useNow } from "./useNow";

export function LiveChip({ settings }: { settings: Settings }) {
  const now = useNow(15_000);
  return <StatusChip status={now === null ? null : votingStatus(settings, now)} />;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Countdown to opening (loading) or closing (online / rebooting), on the boot bar. */
export function Countdown({ settings }: { settings: Settings }) {
  const now = useNow(1000);
  if (now === null) {
    return (
      <div aria-hidden="true">
        <div className="skeleton h-4 w-40 rounded" />
        <div className="skeleton mt-3 h-14 w-64 rounded" />
        <div className="skeleton mt-4 h-3.5 w-full rounded" />
      </div>
    );
  }
  const status = votingStatus(settings, now);
  const target =
    status === "loading" ? settings.opens_at : status === "offline" ? null : settings.mode === "force_open" ? null : settings.closes_at;
  const label = status === "loading" ? "voting opens in" : status === "offline" ? "voting closed" : target ? "voting closes in" : "voting is open";
  const parts = target ? countdownParts(Date.parse(target) - now) : null;
  const progress = status === "offline" ? 1 : status === "loading" ? 0 : windowProgress(settings, now);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <p className="t-label text-[11px] text-white/85">{label}</p>
        <p className="t-system text-sm font-semibold text-white">{Math.round(progress * 100)}%</p>
      </div>
      {parts && (
        <p className="mt-3 flex items-end gap-3 text-gold" aria-label={`${parts.d} days ${parts.h} hours ${parts.m} minutes`}>
          {parts.d > 0 && <Unit n={String(parts.d)} u="d" />}
          <Unit n={pad(parts.h)} u="h" />
          <Unit n={pad(parts.m)} u="m" />
          {parts.d === 0 && <Unit n={pad(parts.s)} u="s" />}
        </p>
      )}
      <BootBar value={progress} segments={12} className="mt-4" label="voting window elapsed" />
    </div>
  );
}

function Unit({ n, u }: { n: string; u: string }) {
  return (
    <span className="flex items-end gap-1" aria-hidden="true">
      <span className="t-display" style={{ fontSize: "clamp(48px, 12vw, 72px)" }}>{n}</span>
      <span className="t-system pb-1.5 text-sm text-white/70">{u}</span>
    </span>
  );
}
