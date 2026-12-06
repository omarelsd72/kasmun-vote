"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BootBar } from "@/components/brand/BootBar";
import { PixelIcon } from "@/components/brand/PixelIcon";
import { StatusChip } from "@/components/brand/StatusChip";
import type { Results } from "@/lib/types";

type Gate = "loading" | "ok" | "signin" | "vote" | "error";
const POLL_MS = 7000;

export function Leaderboard() {
  const [data, setData] = useState<Results | null>(null);
  const [gate, setGate] = useState<Gate>("loading");
  const [stale, setStale] = useState(false);
  const failures = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/results", { cache: "no-store" });
      if (res.status === 401) return setGate("signin");
      if (res.status === 403) return setGate("vote");
      if (!res.ok) throw new Error(String(res.status));
      setData(await res.json());
      setGate("ok");
      setStale(false);
      failures.current = 0;
    } catch {
      failures.current++;
      setStale(true);
      setGate((g) => (g === "loading" ? "error" : g));
    }
  }, []);

  // Poll every ~7s with backoff on failure; pause while the tab is hidden.
  useEffect(() => {
    let stopped = false;
    const schedule = () => {
      const delay = Math.min(60_000, POLL_MS * 2 ** failures.current) + Math.random() * 800;
      timer.current = setTimeout(async () => {
        if (stopped) return;
        if (document.visibilityState === "visible") await load();
        schedule();
      }, delay);
    };
    const kick = setTimeout(() => load().then(schedule), 0);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stopped = true;
      clearTimeout(kick);
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  if (gate === "loading")
    return (
      <div className="mt-8 space-y-3" aria-label="loading results">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton h-20 rounded-xl" />
        ))}
      </div>
    );

  if (gate === "signin" || gate === "vote")
    return (
      <div className="panel mt-8 max-w-lg p-6">
        <p className="t-label text-[11px] text-gold">locked</p>
        <p className="t-system mt-3 text-sm leading-relaxed">
          the live board unlocks after you vote. everyone sees it once voting closes.
        </p>
        <Link href={gate === "signin" ? "/sign-in?next=/vote" : "/vote"} className="btn btn-gold mt-5">
          {gate === "signin" ? "sign in to vote" : "vote now"}
        </Link>
      </div>
    );

  if (gate === "error" || !data)
    return (
      <div role="alert" className="panel mt-8 max-w-lg p-6">
        <p className="t-system text-sm">the board is reloading. hang on a moment.</p>
        <button className="btn btn-ghost mt-4" onClick={() => (setGate("loading"), load())}>
          retry
        </button>
      </div>
    );

  const max = Math.max(1, ...data.rows.map((r) => r.votes));
  const pct = (n: number) => (data.total ? (n / data.total) * 100 : 0);
  const fmt = (n: number) => (n === 0 ? "0" : n < 10 ? n.toFixed(1) : Math.round(n).toString());

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="t-label text-[11px] text-white/80">total votes</p>
          <p className="t-display mt-2 text-gold" style={{ fontSize: "clamp(56px, 14vw, 96px)" }} aria-live="polite">
            {data.total}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <StatusChip status={data.status} />
          <p className="t-system text-xs text-white/60">{stale ? "reconnecting.." : `updated ${new Date(data.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`}</p>
        </div>
      </div>

      {data.total === 0 && (
        <p className="t-system mt-6 text-sm text-white/80">no votes yet. the board fills up as people vote.</p>
      )}

      <ol className="mt-8 space-y-3" aria-label="committees ranked by votes">
        {data.rows.map((r, i) => {
          const top = i < 3 && r.votes > 0;
          return (
            <li
              key={r.id}
              className={`rounded-xl border-[1.5px] p-4 sm:p-5 ${top ? "border-gold/80 bg-midnight/50" : "border-lilac/25 bg-white/[0.04]"}`}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className={`t-system w-8 text-lg font-semibold ${top ? "text-gold" : "text-white/70"}`} aria-label={`rank ${i + 1}`}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <PixelIcon name={r.icon} size={top ? 36 : 28} color={top ? "#ffc646" : "#ffffff"} />
                </div>
                <div className="text-right">
                  <p className="t-system text-xl font-semibold text-white">{fmt(pct(r.votes))}%</p>
                  <p className="t-system text-xs text-white/65">
                    {r.votes} {r.votes === 1 ? "vote" : "votes"}
                  </p>
                </div>
              </div>
              <p className={`t-display mt-2 whitespace-nowrap ${top ? "text-gold" : "text-white"}`} style={{ fontSize: top ? "clamp(56px, 12vw, 80px)" : 48 }}>
                {r.acronym}
              </p>
              <p className="t-label mt-2 truncate text-[10px] text-white/75">{r.full_name}</p>
              <BootBar value={r.votes / max} segments={20} height={top ? 12 : 8} gap={3} className="mt-4" label={`${r.acronym} ${fmt(pct(r.votes))} percent`} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
