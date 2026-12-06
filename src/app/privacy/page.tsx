import { CutHeadline } from "@/components/brand/CutHeadline";
import { Shell } from "@/components/site/Shell";

export const metadata = { title: "privacy" };

export default function Privacy() {
  const items: [string, string][] = [
    ["what we collect", "your name, your school and your role, plus an anonymous id saved on this device. no email, no password, nothing else."],
    ["why", "to keep one vote per device, and to show organisers a breakdown by role and school."],
    ["who sees it", "only the kas mun revived organisers on the admin list. the public board shows totals per committee, never names."],
    ["how long", "until the comeback committee is announced and checked. after that the organisers delete voter details."],
    ["your choice", "you can change your vote until voting closes. to have your details removed, ask the organisers."],
  ];
  return (
    <Shell crumb="privacy">
      <div className="mt-10">
        <CutHeadline lines={["PRIVACY"]} size="min(96px, calc((100vw - 40px) * 0.2))" hairlines bleed="2rem" />
        <dl className="mt-8 max-w-xl space-y-6">
          {items.map(([k, v]) => (
            <div key={k}>
              <dt className="t-label text-[11px] text-gold">{k}</dt>
              <dd className="t-system mt-2 text-sm leading-relaxed text-white/85">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Shell>
  );
}
