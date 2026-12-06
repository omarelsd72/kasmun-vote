import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { Footer } from "./Footer";

/** Page frame: viewfinder corners, compact header, boot band footer. */
export function Shell({ children, crumb, wide = false, header = true }: { children: ReactNode; crumb?: string; wide?: boolean; header?: boolean }) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <div className="viewfinder pointer-events-none fixed inset-2 z-0 sm:inset-4" aria-hidden="true">
        <span className="vf-b" />
      </div>
      {header && (
        <header className={`relative z-10 mx-auto flex w-full items-center justify-between gap-3 px-5 pt-5 sm:px-8 sm:pt-7 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>
          <Link href="/" aria-label="KAS MUN Revived, home" className="-m-2 rounded">
            <Logo width={140} />
          </Link>
          {crumb && <p className="t-system truncate text-xs text-white/70">{`// ${crumb}`}</p>}
        </header>
      )}
      <main id="main" className={`relative z-10 mx-auto w-full flex-1 px-5 pb-16 sm:px-8 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>
        {children}
      </main>
      <Footer />
    </div>
  );
}
