"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PixelIcon } from "@/components/brand/PixelIcon";
import { StatusChip } from "@/components/brand/StatusChip";
import { Tag } from "@/components/brand/Tag";
import { fetchWithRetry, readError } from "@/lib/client-fetch";
import { isOpen, votingStatus } from "@/lib/status";
import type { Committee, Me, Status } from "@/lib/types";
import { Success } from "./Success";

const PICK_KEY = "kasmun:pick";

type Phase = "checking" | "ready" | "error";

export function VoteApp({ committees }: { committees: Committee[] }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("checking");
  const [me, setMe] = useState<Me | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Committee | null>(null);
  const [reload, setReload] = useState(0);
  const inFlight = useRef(false);

  const byId = useMemo(() => new Map(committees.map((c) => [c.id, c])), [committees]);
  const current = me?.vote ? byId.get(me.vote.committee_id) ?? null : null;

  // Session, profile, current vote and live window.
  useEffect(() => {
    let alive = true;
    fetchWithRetry("/api/me", { cache: "no-store" }, { attempts: 4 })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readError(res));
        const data: Me = await res.json();
        if (!alive) return;
        if (!data.signedIn) return router.replace("/sign-in?next=/vote");
        if (!data.profile) return router.replace("/profile?next=/vote");
        setMe(data);
        setStatus(votingStatus(data.settings));
        // keep a pick that survived a failed request or reload
        const saved = sessionStorage.getItem(PICK_KEY);
        setSelected(saved && byId.has(saved) ? saved : data.vote?.committee_id ?? null);
        setPhase("ready");
      })
      .catch(() => alive && setPhase("error"));
    return () => {
      alive = false;
    };
  }, [router, byId, reload]);

  // Re-evaluate the window every 30s (deadline passing while the page is open).
  useEffect(() => {
    if (!me) return;
    const id = setInterval(() => setStatus(votingStatus(me.settings)), 30_000);
    return () => clearInterval(id);
  }, [me]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return committees;
    return committees.filter((c) => `${c.acronym} ${c.full_name} ${c.description}`.toLowerCase().includes(q));
  }, [committees, query]);

  const open = status ? isOpen(status) : false;
  const selectedCommittee = selected ? byId.get(selected) ?? null : null;

  function choose(id: string) {
    if (!open || submitting) return;
    setSelected(id);
    setError(null);
    sessionStorage.setItem(PICK_KEY, id);
    if (id === me?.vote?.committee_id) return setConfirming(false);
    setConfirming(true);
  }

  const submit = useCallback(async () => {
    if (!selected || inFlight.current) return; // double taps never send twice
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    setRetrying(0);
    try {
      const res = await fetchWithRetry(
        "/api/vote",
        { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ committeeId: selected }) },
        { attempts: 6, onRetry: (n) => setRetrying(n) },
      );
      if (res.status === 401) return router.replace("/sign-in?next=/vote");
      if (!res.ok) {
        const body = await res.clone().json().catch(() => null);
        if (body?.error?.code === "profile_missing") return router.replace("/profile?next=/vote");
        if (body?.error?.code === "voting_closed") setStatus("offline");
        throw new Error(await readError(res));
      }
      sessionStorage.removeItem(PICK_KEY);
      const c = byId.get(selected)!;
      setMe((m) => (m ? { ...m, vote: { committee_id: selected, updated_at: new Date().toISOString() } } : m));
      setConfirming(false);
      setDone(c);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "connection lost. your pick is saved here, try again.");
    } finally {
      inFlight.current = false;
      setSubmitting(false);
      setRetrying(0);
    }
  }, [selected, byId, router]);

  if (done) return <Success committee={done} onChange={() => setDone(null)} />;

  if (committees.length === 0) {
    return (
      <div className="panel mt-10 max-w-lg p-6">
        <p className="t-label text-[11px] text-gold">no signal</p>
        <p className="t-system mt-3 text-sm leading-relaxed">the committee list is still loading in from the organisers. check back soon.</p>
      </div>
    );
  }

  return (
    <div className="mt-8">
      {/* status row */}
      <div className="flex flex-wrap items-center gap-3" aria-live="polite">
        <StatusChip status={phase === "ready" ? status : null} />
        {phase === "checking" && <p className="t-system text-xs text-white/70">checking your session..</p>}
        {current && phase === "ready" && (
          <p className="t-system text-xs text-white/85">
            current pick: <span className="text-gold">{current.acronym.toLowerCase()}</span>
            {open ? " · you can still change it" : ""}
          </p>
        )}
      </div>

      {phase === "error" && (
        <div role="alert" className="panel mt-6 max-w-lg p-5">
          <p className="t-system text-sm">couldn&apos;t reach the system. it might be busy, give it a second.</p>
          <button className="btn btn-ghost mt-4" onClick={() => {
              setPhase("checking");
              setReload((n) => n + 1);
            }}>
            retry
          </button>
        </div>
      )}

      {phase === "ready" && status && !open && (
        <div className="panel mt-6 max-w-lg p-5">
          <p className="t-label text-[11px] text-gold">{status === "loading" ? "loading" : "offline"}</p>
          <p className="t-system mt-2 text-sm leading-relaxed">
            {status === "loading"
              ? "voting hasn't opened yet. have a look around, the grid unlocks when it goes live."
              : "voting is closed. thanks for showing up."}
          </p>
          <Link href="/results" className="btn btn-ghost mt-4">
            see the board
          </Link>
        </div>
      )}

      {/* search */}
      <div className="mt-6 max-w-md">
        <label htmlFor="search" className="t-label mb-2 block text-[11px] text-white/85">
          search
        </label>
        <input
          id="search"
          type="search"
          className="field"
          placeholder="acronym or name"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          enterKeyHint="search"
        />
      </div>

      <p className="sr-only" aria-live="polite">
        {filtered.length} committees shown
      </p>

      {filtered.length === 0 ? (
        <div className="panel mt-6 p-6">
          <p className="t-system text-sm">
            nothing matches &ldquo;{query}&rdquo;.{" "}
            <button className="underline underline-offset-4" onClick={() => setQuery("")}>
              clear search
            </button>
          </p>
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 lg:grid-cols-3" aria-label="committees">
          {filtered.map((c, i) => {
            const isSel = selected === c.id;
            const isCurrent = me?.vote?.committee_id === c.id;
            return (
              <li key={c.id} className="fade-up" style={{ "--d": `${Math.min(i, 12) * 30}ms` } as React.CSSProperties}>
                <button
                  type="button"
                  onClick={() => choose(c.id)}
                  disabled={phase !== "ready" || !open}
                  aria-pressed={isSel}
                  aria-label={`${c.acronym}, ${c.full_name}${isCurrent ? ", your current pick" : ""}`}
                  className={`group relative flex h-full w-full flex-col rounded-xl border-[1.5px] p-4 text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.985] disabled:cursor-default ${
                    isSel ? "border-gold bg-midnight/55" : "border-lilac/35 bg-white/[0.05] enabled:hover:border-lilac/70 enabled:hover:bg-white/[0.08]"
                  }`}
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className={`t-display whitespace-nowrap ${isSel ? "text-gold" : "text-white"}`} style={{ fontSize: 48 }}>
                      {c.acronym}
                    </span>
                    <PixelIcon name={c.icon} size={40} color={isSel ? "#ffc646" : "#ffffff"} className="mt-1 shrink-0" />
                  </span>
                  <span className="t-label mt-3 block text-[10px] leading-relaxed text-white/90">{c.full_name}</span>
                  <span className="t-system mt-2 block text-[13px] leading-relaxed text-white/75">{c.description}</span>
                  {isCurrent && (
                    <span className="mt-3">
                      <Tag tone="green">your pick</Tag>
                    </span>
                  )}
                  {isSel && <span className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full bg-gold" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* lock-in bar when a different committee is selected but the sheet is closed */}
      {phase === "ready" && open && selectedCommittee && !confirming && selected !== me?.vote?.committee_id && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-lilac/30 bg-midnight/95 px-5 py-3 backdrop-blur sheet-in">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <p className="t-system text-sm">
              selected: <span className="text-gold">{selectedCommittee.acronym.toLowerCase()}</span>
            </p>
            <button className="btn btn-gold" onClick={() => setConfirming(true)}>
              lock in
            </button>
          </div>
        </div>
      )}

      {confirming && selectedCommittee && (
        <ConfirmSheet
          committee={selectedCommittee}
          replacing={current && current.id !== selectedCommittee.id ? current : null}
          submitting={submitting}
          retrying={retrying}
          error={error}
          onCancel={() => {
            if (!submitting) setConfirming(false);
          }}
          onConfirm={submit}
        />
      )}
    </div>
  );
}

function ConfirmSheet({
  committee,
  replacing,
  submitting,
  retrying,
  error,
  onCancel,
  onConfirm,
}: {
  committee: Committee;
  replacing: Committee | null;
  submitting: boolean;
  retrying: number;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
      if (e.key === "Tab" && dialogRef.current) {
        const f = dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled])");
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="presentation">
      <div className="absolute inset-0 bg-midnight/75" onClick={onCancel} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="sheet-in relative w-full max-w-md rounded-t-2xl border border-lilac/35 bg-reboot p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-2xl"
      >
        <p className="t-label text-[11px] text-white/80">confirm</p>
        <h2 id="confirm-title" className="mt-3 flex flex-wrap items-baseline gap-x-3">
          <span className="t-system text-xl text-white">lock in</span>
          <span className="t-display text-gold" style={{ fontSize: 56 }}>
            {committee.acronym}
          </span>
          <span className="t-system text-xl text-white">?</span>
        </h2>
        <p className="t-label mt-3 text-[10px] leading-relaxed text-white/80">{committee.full_name}</p>
        {replacing && (
          <p className="t-system mt-3 text-sm text-white/80">
            this replaces your vote for {replacing.acronym.toLowerCase()}.
          </p>
        )}
        <div aria-live="assertive">
          {submitting && retrying > 0 && <p className="t-system mt-4 text-sm text-gold">the system is busy. retrying safely ({retrying})..</p>}
          {error && !submitting && (
            <p role="alert" className="t-system mt-4 text-sm text-gold">
              {error}
            </p>
          )}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
            cancel
          </button>
          <button ref={confirmRef} type="button" className="btn btn-gold" onClick={onConfirm} disabled={submitting} aria-busy={submitting}>
            {submitting ? "locking.." : error ? "try again" : "confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}
