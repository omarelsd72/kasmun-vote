import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/Logo";
import { AdminSignIn } from "@/components/admin/AdminSignIn";
import { getAdmin } from "@/lib/auth";
import { adminLogout } from "./session-actions";

// Organiser-only, always per request: allowed to block instead of prerendering a shell.
export const instant = false;


export const metadata = { title: "admin", robots: { index: false } };

const NAV = [
  ["/admin", "overview"],
  ["/admin/committees", "committees"],
  ["/admin/settings", "voting window"],
  ["/admin/votes", "votes"],
  ["/admin/log", "log"],
] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-midnight/40">
      <header className="border-b border-lilac/25 bg-reboot">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
          <Link href="/" aria-label="home">
            <Logo width={120} />
          </Link>
          <nav aria-label="admin" className="flex flex-wrap gap-x-5 gap-y-1">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} className="t-label text-[10px] text-white/85 hover:text-gold">
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-5 py-8">
        <Suspense fallback={<p className="t-system text-sm text-white/70">checking access..</p>}>
          <Guard>{children}</Guard>
        </Suspense>
      </main>
    </div>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  const admin = await getAdmin();
  if (!admin)
    return (
      <div className="panel max-w-lg p-6">
        <p className="t-label text-[11px] text-gold">organisers only</p>
        <p className="t-system mt-3 text-sm leading-relaxed">enter the admin password.</p>
        <AdminSignIn />
      </div>
    );
  return (
    <>
      <form action={adminLogout} className="mb-6 flex items-center gap-4">
        <p className="t-system text-xs text-white/60">{"// signed in as admin"}</p>
        <button type="submit" className="t-system text-xs text-white/75 underline underline-offset-4 hover:text-white">
          sign out
        </button>
      </form>
      {children}
    </>
  );
}
