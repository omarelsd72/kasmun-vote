"use client";
import { useActionState } from "react";
import type { ActionResult } from "@/app/admin/actions";

export function ActionForm({
  action,
  children,
  submit = "save",
  className = "",
}: {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  submit?: string;
  className?: string;
}) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form action={run} className={className}>
      {children}
      <div className="mt-4 flex items-center gap-4">
        <button className="btn btn-gold" disabled={pending}>
          {pending ? "saving.." : submit}
        </button>
        <span aria-live="polite" className={`t-system text-sm ${state?.ok ? "text-green" : "text-gold"}`}>
          {state?.message}
        </span>
      </div>
    </form>
  );
}

export function ConfirmButton({ children, message, className = "" }: { children: React.ReactNode; message: string; className?: string }) {
  return (
    <button
      className={className}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
