import Link from "next/link";
import { CutHeadline } from "@/components/brand/CutHeadline";
import { DataRain, PixelCluster, SignalRings } from "@/components/brand/Decor";
import { ResponsiveLogo } from "@/components/brand/Logo";
import { SystemLine } from "@/components/brand/Tag";
import { Footer } from "@/components/site/Footer";
import { Countdown, LiveChip } from "@/components/site/LiveStatus";
import { getSettings } from "@/lib/data";

// Static: served from the cache; the window settings refresh when an admin edits them.
export default async function Home() {
  const settings = await getSettings();
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <div className="viewfinder pointer-events-none fixed inset-2 z-0 sm:inset-4" aria-hidden="true">
        <span className="vf-b" />
      </div>
      <SignalRings className="-right-[260px] -top-[220px] w-[620px] sm:-right-[200px] sm:w-[820px]" />
      <DataRain className="right-6 top-24 hidden sm:flex" cols={8} rows={16} />

      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-5 pt-6 sm:px-10 sm:pt-9">
        <p className="t-system truncate text-xs text-white/75">{"// kasmun_revived.vote"}</p>
        <LiveChip settings={settings} />
      </header>

      <main id="main" className="relative z-10 mx-auto w-full max-w-5xl flex-1 px-5 pb-40 sm:px-10">
        <div className="-ml-[18px] mt-4 sm:mt-8">
          <ResponsiveLogo full={420} compact={220} priority />
        </div>

        <div className="mt-2">
          <CutHeadline
            lines={["BRING IT BACK"]}
            size="clamp(56px, calc((100vw - 80px) * 0.13), 132px)"
            mobileLines={["BRING", "IT BACK"]}
            mobileSize="min(96px, calc((100vw - 40px) * 0.24))"
            hairlines
            scan
            bleed="2.5rem"
          />
        </div>

        <SystemLine cursor className="mt-6 text-base text-white sm:text-lg">
          {"{ searching for your committee.. }"}
        </SystemLine>
        <p className="t-system mt-3 max-w-md text-sm leading-relaxed text-white/80">
          twenty committees. one comeback. pick the one you want back, one vote per account, change it any time before the deadline.
        </p>

        <section aria-label="voting window" className="panel mt-8 max-w-md p-5">
          <Countdown settings={settings} />
        </section>

        <div className="mt-8 flex max-w-md flex-col gap-3 sm:flex-row">
          <Link href="/vote" className="btn btn-gold w-full sm:w-auto">
            vote now
          </Link>
          <Link href="/results" className="btn btn-ghost w-full sm:w-auto">
            the board
          </Link>
        </div>
      </main>

      <div className="relative z-0 h-0">
        <PixelCluster corner="bottom-left" className="!bottom-0" />
      </div>
      <Footer />
    </div>
  );
}
