"use client";
import { useActionState } from "react";
import { adminLogin, type LoginState } from "@/app/admin/session-actions";

export function AdminSignIn() {
  const [state, action, pending] = useActionState<LoginState, FormData>(adminLogin, null);
  return (
    <form action={action} className="mt-5 space-y-3">
      <label className="block">
        <span className="t-label mb-1 block text-[10px] text-white/80">password</span>
        <input type="password" name="password" required autoComplete="current-password" className="field t-keepcase w-full" />
      </label>
      <button type="submit" disabled={pending} className="btn btn-gold">
        {pending ? "checking.." : "enter"}
      </button>
      {state?.message && (
        <p role="alert" className="t-system text-sm text-gold">
          {state.message}
        </p>
      )}
    </form>
  );
}
