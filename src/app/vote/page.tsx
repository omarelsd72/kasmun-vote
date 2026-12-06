import { CutHeadline } from "@/components/brand/CutHeadline";
import { SystemLine } from "@/components/brand/Tag";
import { Shell } from "@/components/site/Shell";
import { getCommittees } from "@/lib/data";
import { VoteApp } from "./VoteApp";

export const metadata = { title: "vote" };

// The committee list is static, cached content. The voter's session and current
// pick load on the client, so this page never hits the database per visitor.
export default async function VotePage() {
  const committees = await getCommittees();
  return (
    <Shell crumb="vote" wide>
      <div className="mt-8 sm:mt-12">
        <CutHeadline lines={["PICK ONE"]} size="clamp(48px, calc((100vw - 40px) * 0.2), 112px)" hairlines scan bleed="2rem" />
        <SystemLine className="mt-4 text-sm text-white/85 sm:text-base">
          {"{ which committee should come back? }"}
        </SystemLine>
      </div>
      <VoteApp committees={committees} />
    </Shell>
  );
}
