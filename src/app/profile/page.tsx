import { Suspense } from "react";
import { CutHeadline } from "@/components/brand/CutHeadline";
import { SystemLine } from "@/components/brand/Tag";
import { Shell } from "@/components/site/Shell";
import { ProfileForm } from "./ProfileForm";

export const metadata = { title: "your profile" };

export default function ProfilePage() {
  return (
    <Shell crumb="profile">
      <div className="mt-10 sm:mt-14">
        <CutHeadline lines={["WHO ARE", "YOU"]} size="min(96px, calc((100vw - 40px) * 0.19))" hairlines scan bleed="2rem" />
        <SystemLine cursor className="mt-5 text-base">
          {"{ three quick details }"}
        </SystemLine>
        <Suspense fallback={<div className="skeleton mt-8 h-72 w-full max-w-md rounded-xl" />}>
          <ProfileForm />
        </Suspense>
      </div>
    </Shell>
  );
}
