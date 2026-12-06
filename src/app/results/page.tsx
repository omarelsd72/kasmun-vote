import { CutHeadline } from "@/components/brand/CutHeadline";
import { SystemLine } from "@/components/brand/Tag";
import { Shell } from "@/components/site/Shell";
import { Leaderboard } from "./Leaderboard";

export const metadata = { title: "the board" };

export default function ResultsPage() {
  return (
    <Shell crumb="results" wide>
      <div className="mt-8 sm:mt-12">
        <CutHeadline lines={["THE BOARD"]} size="clamp(56px, 10vw, 112px)" mobileLines={["THE", "BOARD"]} mobileSize="min(96px, calc((100vw - 40px) * 0.26))" hairlines scan bleed="2rem" />
        <SystemLine className="mt-4 text-sm text-white/85 sm:text-base">
          {"{ live totals, refreshed every few seconds }"}
        </SystemLine>
      </div>
      <Leaderboard />
    </Shell>
  );
}
