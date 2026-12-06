import { Suspense } from "react";
import { CutHeadline } from "@/components/brand/CutHeadline";
import { SystemLine } from "@/components/brand/Tag";
import { Shell } from "@/components/site/Shell";
import { StartButton } from "./StartButton";

export const metadata = { title: "start" };

export default function SignIn() {
  return (
    <Shell crumb="start">
      <div className="mt-10 sm:mt-16">
        <CutHeadline lines={["START"]} size="min(104px, calc((100vw - 40px) * 0.27))" hairlines scan bleed="2rem" />
        <SystemLine cursor className="mt-5 text-base">
          {"{ one device, one vote }"}
        </SystemLine>
        <p className="t-system mt-3 max-w-md text-sm leading-relaxed text-white/80">
          no account needed. your vote is saved on this device, so use the same phone to change your pick until voting closes. one vote per person, please.
        </p>
        <div className="mt-8 max-w-md">
          <Suspense fallback={<div className="skeleton h-[52px] w-full rounded-md" />}>
            <StartButton />
          </Suspense>
        </div>
        <p className="t-system mt-6 max-w-md text-xs leading-relaxed text-white/65">
          we keep your name, school and role, only to count votes fairly. voters are never shown publicly.{" "}
          <a href="/privacy" className="underline underline-offset-4 hover:text-white">
            privacy note
          </a>
        </p>
      </div>
    </Shell>
  );
}
