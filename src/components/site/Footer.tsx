import Link from "next/link";
import { BootBand } from "@/components/brand/Decor";

export function Footer() {
  return (
    <footer className="relative z-10 mt-auto">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 pb-4 text-xs sm:px-8" aria-label="footer">
        <Link className="t-system text-white/75 underline-offset-4 hover:text-white hover:underline" href="/results">
          results
        </Link>
        <Link className="t-system text-white/75 underline-offset-4 hover:text-white hover:underline" href="/privacy">
          privacy
        </Link>
        <span className="t-system ml-auto text-white/50">{"// kas mun revived"}</span>
      </nav>
      <BootBand />
    </footer>
  );
}
