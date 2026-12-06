"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { supabaseBrowser } from "@/lib/supabase/browser";

const ERRORS: Record<string, string> = {
  missing_code: "that link was incomplete. tap start again.",
  sign_in_failed: "that didn't go through. tap start again.",
};

/** Per-device sign-in: an anonymous account saved in this browser. No email, no password. */
export function StartButton() {
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.get("next");
  const next = raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/vote";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(ERRORS[params.get("error") ?? ""] ?? null);

  async function start() {
    if (!isSupabaseConfigured()) {
      setError("voting isn't set up yet (missing supabase keys).");
      return;
    }
    setBusy(true);
    setError(null);
    const db = supabaseBrowser();
    const { data: existing } = await db.auth.getSession();
    if (!existing.session) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const { error } = await db.auth.signInAnonymously();
        if (!error) break;
        if (attempt === 2 || (error.status && error.status < 500 && error.status !== 429)) {
          setBusy(false);
          setError(
            error.status === 429
              ? "lots of people are joining from this network. wait a minute and tap start again."
              : "couldn't connect. check your connection and try again.",
          );
          return;
        }
        await new Promise((r) => setTimeout(r, 600 * 2 ** attempt));
      }
    }
    router.replace(`/profile?next=${encodeURIComponent(next)}`);
  }

  return (
    <div>
      <button type="button" onClick={start} disabled={busy} className="btn btn-gold w-full">
        {busy ? "booting.." : "start"}
      </button>
      {error && (
        <p role="alert" className="t-system mt-3 text-sm text-gold">
          {error}
        </p>
      )}
    </div>
  );
}
