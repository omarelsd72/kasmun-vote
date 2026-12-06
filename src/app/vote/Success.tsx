"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CutHeadline } from "@/components/brand/CutHeadline";
import { PixelCluster } from "@/components/brand/Decor";
import { PixelIcon } from "@/components/brand/PixelIcon";
import { Tag } from "@/components/brand/Tag";
import { renderStory } from "@/lib/story";
import type { Committee } from "@/lib/types";

export function Success({ committee, onChange }: { committee: Committee; onChange: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [shareState, setShareState] = useState<"preparing" | "ready" | "error">("preparing");
  const [note, setNote] = useState<string | null>(null);

  // Prepare the story image up front, so the share sheet opens straight from the tap.
  useEffect(() => {
    let alive = true;
    renderStory(committee, window.location.host)
      .then((blob) => {
        if (!alive) return;
        setFile(new File([blob], `kasmun-${committee.acronym.toLowerCase()}-story.png`, { type: "image/png" }));
        setShareState("ready");
      })
      .catch(() => alive && setShareState("error"));
    return () => {
      alive = false;
    };
  }, [committee]);

  async function share() {
    if (!file) return;
    setNote(null);
    const data = { files: [file], title: "KAS MUN Revived", text: `i voted to bring back ${committee.acronym}.` };
    if (navigator.canShare?.(data)) {
      try {
        await navigator.share(data);
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setNote("saved. post it to your instagram story.");
  }

  return (
    <section className="relative mt-8" aria-labelledby="done-title">
      <div className="flex flex-wrap items-center gap-3" role="status">
        <Tag tone="green">vote registered</Tag>
        <p className="t-system text-sm text-white/85">locked in. you can change it until voting closes.</p>
      </div>

      <div className="panel relative mt-6 overflow-hidden p-5 pb-36 sm:p-8 sm:pb-40">
        <p id="done-title" className="t-system text-sm text-white/80">
          the committee you want back:
        </p>
        <div className="mt-4 flex items-start justify-between gap-4">
          <CutHeadline
            as="h2"
            lines={[committee.acronym]}
            size={`min(160px, calc((min(100vw, 1152px) - 104px) * ${(1.45 / Math.max(3, committee.acronym.length)).toFixed(3)}))`}
            color="#ffc646"
            hairlines
            scan
          />
        </div>
        <div className="mt-4 flex items-center gap-4">
          <PixelIcon name={committee.icon} size={44} />
          <p className="t-label text-[11px] leading-relaxed text-white">{committee.full_name}</p>
        </div>
        <PixelCluster corner="bottom-right" cols={12} rows={6} size={16} />
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button className="btn btn-gold w-full sm:w-auto" onClick={share} disabled={shareState !== "ready"}>
          {shareState === "preparing" ? "preparing story.." : "share to story"}
        </button>
        <Link href="/results" className="btn btn-ghost w-full sm:w-auto">
          see the board
        </Link>
        <button className="btn w-full text-white/80 underline-offset-4 hover:underline sm:w-auto" onClick={onChange}>
          change vote
        </button>
      </div>
      <div aria-live="polite">
        {note && <p className="t-system mt-3 text-sm text-white/85">{note}</p>}
        {shareState === "error" && <p className="t-system mt-3 text-sm text-gold">couldn&apos;t build the story image on this device. a screenshot works too.</p>}
      </div>
    </section>
  );
}
