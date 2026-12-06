"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchWithRetry, readError } from "@/lib/client-fetch";
import { ROLES, type Me, type Role } from "@/lib/types";

export function ProfileForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next")?.startsWith("/") ? params.get("next")! : "/vote";
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [email, setEmail] = useState("");
  const [form, setForm] = useState<{ full_name: string; school: string; role: Role | "" }>({ full_name: "", school: "", role: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    fetchWithRetry("/api/me", { cache: "no-store" }, { attempts: 3 })
      .then(async (res) => {
        if (!alive) return;
        if (!res.ok) throw new Error(await readError(res));
        const me: Me = await res.json();
        if (!me.signedIn) return router.replace(`/sign-in?next=${encodeURIComponent(`/profile?next=${next}`)}`);
        setEmail(me.email ?? "");
        if (me.profile) setForm({ full_name: me.profile.full_name, school: me.profile.school, role: me.profile.role });
        setState("ready");
      })
      .catch(() => alive && setState("error"));
    return () => {
      alive = false;
    };
  }, [router, next, attempt]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (form.full_name.trim().length < 2) return setError("add your full name.");
    if (form.school.trim().length < 2) return setError("add your school.");
    if (!form.role) return setError("pick your role.");
    setSaving(true);
    setError(null);
    try {
      const res = await fetchWithRetry("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.status === 401) return router.replace(`/sign-in?next=${encodeURIComponent("/profile")}`);
      if (!res.ok) throw new Error(await readError(res));
      router.push(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "couldn't save. your answers are still here, try again.");
      setSaving(false);
    }
  }

  if (state === "loading") return <div className="skeleton mt-8 h-72 w-full max-w-md rounded-xl" aria-label="loading your profile" />;
  if (state === "error")
    return (
      <div className="panel mt-8 max-w-md p-5" role="alert">
        <p className="t-system text-sm">couldn&apos;t load your details. the system might be busy.</p>
        <button className="btn btn-ghost mt-4" onClick={() => (setState("loading"), setAttempt((a) => a + 1))}>
          retry
        </button>
      </div>
    );

  return (
    <form onSubmit={submit} className="mt-8 max-w-md space-y-6" noValidate>
      <div>
        <label htmlFor="full_name" className="t-label mb-2 block text-[11px] text-white/85">
          full name
        </label>
        <input
          id="full_name"
          className="field t-keepcase"
          autoComplete="name"
          maxLength={80}
          value={form.full_name}
          onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          placeholder="first and last name"
          required
        />
      </div>
      <div>
        <label htmlFor="school" className="t-label mb-2 block text-[11px] text-white/85">
          school
        </label>
        <input
          id="school"
          className="field t-keepcase"
          autoComplete="organization"
          maxLength={120}
          value={form.school}
          onChange={(e) => setForm({ ...form, school: e.target.value })}
          placeholder="your school"
          required
        />
      </div>
      <fieldset>
        <legend className="t-label mb-2 block text-[11px] text-white/85">role</legend>
        <div className="grid grid-cols-2 gap-2">
          {ROLES.map((r) => (
            <label
              key={r.value}
              className={`t-system flex min-h-[52px] cursor-pointer items-center gap-3 rounded-lg border-[1.5px] px-4 text-sm transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-gold ${
                form.role === r.value ? "border-gold bg-gold text-midnight" : "border-lilac/45 hover:bg-white/5"
              }`}
            >
              <input type="radio" name="role" value={r.value} checked={form.role === r.value} onChange={() => setForm({ ...form, role: r.value })} className="sr-only" />
              {r.label}
            </label>
          ))}
        </div>
      </fieldset>
      {email && <p className="t-system text-xs text-white/60">signed in as <span className="t-keepcase">{email}</span></p>}
      {error && (
        <p role="alert" className="t-system text-sm text-gold">
          {error}
        </p>
      )}
      <button type="submit" disabled={saving} className="btn btn-gold w-full">
        {saving ? "saving.." : "save and continue"}
      </button>
      <p className="t-system text-xs leading-relaxed text-white/60">
        only organisers see these details. <Link href="/privacy" className="underline underline-offset-4">privacy note</Link>
      </p>
    </form>
  );
}
