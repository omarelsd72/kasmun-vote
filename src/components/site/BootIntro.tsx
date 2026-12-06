import { BootBar } from "@/components/brand/BootBar";

// Short boot-up on the first load of a session. Pure CSS: it fades itself out at
// 1.25s, and html[data-booted] hides it on later loads (see the script in layout).
export function BootIntro() {
  return (
    <div className="boot-overlay" aria-hidden="true">
      <style>{`html[data-booted] .boot-overlay{display:none}
      .boot-fill>span{animation:segon 1ms both}
      ${Array.from({ length: 12 }, (_, i) => `.boot-fill>span:nth-child(${i + 1}){animation-delay:${80 + i * 85}ms}`).join("")}
      @keyframes segon{to{background:#ffc646}}`}</style>
      <div className="w-[min(78vw,420px)]">
        <p className="t-system text-sm text-white/80">{"// system reboot"}</p>
        <p className="t-label mt-3 text-[11px] text-gold">loading kas mun..</p>
        <BootBar value={0} segments={12} height={12} className="boot-fill mt-4" />
      </div>
    </div>
  );
}
