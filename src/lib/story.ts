// Instagram story (1080 x 1920) in the brand style, drawn on a canvas in the browser.
import { iconRects } from "@/lib/icons";
import type { Committee } from "@/lib/types";

const W = 1080;
const H = 1920;
const C = { blue: "#260bcf", midnight: "#0d0550", gold: "#ffc646", pink: "#ff3d7f", green: "#00bf63", lilac: "#9c8cff", white: "#ffffff" };

function fam(v: string, fallback: string) {
  const f = getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  return f || fallback;
}
function loadImg(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}
type Ctx = CanvasRenderingContext2D & { letterSpacing?: string };

function spaced(ctx: Ctx, text: string, x: number, y: number, em: number, size: number, align: "left" | "center" = "left") {
  if (typeof (ctx as { letterSpacing?: unknown }).letterSpacing === "string") {
    ctx.letterSpacing = `${em * size}px`;
    ctx.textAlign = align;
    ctx.fillText(text, align === "center" ? x + (em * size) / 2 : x, y);
    ctx.letterSpacing = "0px";
    return;
  }
  // manual tracking fallback
  const chars = [...text];
  const width = chars.reduce((w, ch) => w + ctx.measureText(ch).width + em * size, 0) - em * size;
  let cx = align === "center" ? x - width / 2 : x;
  ctx.textAlign = "left";
  for (const ch of chars) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + em * size;
  }
}

function wrap(ctx: Ctx, text: string, maxW: number, em: number, size: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  const width = (s: string) => ctx.measureText(s).width + s.length * em * size;
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (width(t) > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

export async function renderStory(committee: Committee, host: string): Promise<Blob> {
  const display = fam("--font-blanka", "Arial Black");
  const label = fam("--font-rqnd", "Arial");
  const system = fam("--font-neotech", "Arial");
  await Promise.all([
    document.fonts.load(`800 200px ${display}`),
    document.fonts.load(`400 40px ${label}`),
    document.fonts.load(`400 40px ${system}`),
  ]).catch(() => {});
  const [logo, rings, band] = await Promise.all([
    loadImg("/brand/logo-primary.svg"),
    loadImg("/brand/signal-rings.svg"),
    loadImg("/brand/boot-band.svg"),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d") as Ctx;

  // field + depth
  ctx.fillStyle = C.blue;
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, H * 0.55, 0, H);
  g.addColorStop(0, "rgba(13,5,80,0)");
  g.addColorStop(1, "rgba(13,5,80,0.55)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // signal rings off the top-right edge
  ctx.globalAlpha = 0.9;
  ctx.drawImage(rings, W - 560, -620, 1300, 1300);
  ctx.globalAlpha = 1;

  // data rain: quiet texture in the empty space right of the tag, never behind text
  ctx.font = `400 28px ${system}`;
  ctx.fillStyle = C.lilac;
  for (let col = 0; col < 5; col++) {
    for (let r = 0; r < 4 + (col % 3); r++) {
      ctx.globalAlpha = 0.3 * (1 - r / 7);
      ctx.fillText((col * 7 + r * 3) % 5 > 2 ? "1" : "0", 790 + col * 40, 520 + r * 36);
    }
  }
  ctx.globalAlpha = 1;

  // viewfinder corners
  ctx.strokeStyle = "rgba(156,140,255,0.5)";
  ctx.lineWidth = 5;
  const m = 56;
  const L = 96;
  const corners: [number, number, number, number][] = [
    [m, m, 1, 1],
    [W - m, m, -1, 1],
    [m, H - m - 120, 1, -1],
    [W - m, H - m - 120, -1, -1],
  ];
  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x, y + dy * L);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * L, y);
    ctx.stroke();
  }

  // system line
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = `400 32px ${system}`;
  spaced(ctx, "// kasmun_revived.vote", 120, 170, 0.15, 32);

  // logo (as supplied), with clear space
  const lw = 760;
  const lh = (lw * 864.85) / 4133.53;
  ctx.drawImage(logo, (W - lw) / 2, 260, lw, lh);

  // success tag (green = success)
  const tagY = 560;
  ctx.font = `400 30px ${label}`;
  const tagText = "VOTE REGISTERED";
  const tw = ctx.measureText(tagText).width + tagText.length * 0.3 * 30 + 110;
  ctx.fillStyle = C.green;
  ctx.beginPath();
  ctx.moveTo(120 + 26, tagY);
  ctx.lineTo(120 + tw, tagY);
  ctx.lineTo(120 + tw - 26, tagY + 72);
  ctx.lineTo(120, tagY + 72);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = C.midnight;
  spaced(ctx, tagText, 120 + 55, tagY + 48, 0.3, 30);

  ctx.fillStyle = C.white;
  ctx.font = `400 40px ${system}`;
  spaced(ctx, "the committee i want back:", 120, 760, 0.15, 40);

  // the acronym, in gold, with a real cut (cleared pixels, not painted blue)
  let size = 360;
  ctx.font = `800 ${size}px ${display}`;
  while (ctx.measureText(committee.acronym).width > 840 && size > 120) {
    size -= 8;
    ctx.font = `800 ${size}px ${display}`;
  }
  const mH = ctx.measureText("H");
  const cap = mH.actualBoundingBoxAscent || size * 0.72;
  const baseline = 830 + cap + 40;
  const layer = document.createElement("canvas");
  layer.width = W;
  layer.height = H;
  const lctx = layer.getContext("2d")!;
  lctx.font = ctx.font;
  lctx.fillStyle = C.gold;
  lctx.textBaseline = "alphabetic";
  lctx.fillText(committee.acronym, 120, baseline);
  const capTop = baseline - cap;
  const cutTop = capTop + cap * 0.435;
  const cutH = cap * 0.17;
  lctx.clearRect(0, cutTop, W, cutH);
  ctx.drawImage(layer, 0, 0);
  // hairlines carry the cut to the frame edge
  const textW = ctx.measureText(committee.acronym).width;
  ctx.fillStyle = "rgba(156,140,255,0.5)";
  ctx.fillRect(120 + textW + 24, cutTop, W - (120 + textW + 24), 3);
  ctx.fillRect(120 + textW + 24, cutTop + cutH - 3, W - (120 + textW + 24), 3);

  // pixel icon, white
  const icon = iconRects(committee.icon);
  const ps = 14;
  const ix = W - 120 - 11 * ps;
  const iy = baseline + 70;
  ctx.fillStyle = C.white;
  for (const [x, y] of icon) ctx.fillRect(ix + x * ps + 1, iy + y * ps + 1, ps - 2, ps - 2);

  // full name in the label face
  ctx.fillStyle = C.white;
  ctx.font = `400 30px ${label}`;
  const lines = wrap(ctx, committee.full_name.toUpperCase(), 640, 0.3, 30);
  lines.forEach((l, i) => spaced(ctx, l, 120, baseline + 110 + i * 54, 0.3, 30));

  // boot bar, full
  const barY = 1430;
  ctx.font = `400 26px ${label}`;
  ctx.fillStyle = C.white;
  spaced(ctx, "REVIVING", 120, barY - 30, 0.3, 26);
  ctx.font = `600 30px ${system}`;
  ctx.textAlign = "right";
  ctx.fillText("100%", W - 120, barY - 28);
  ctx.textAlign = "left";
  const segs = 12;
  const gap = 12;
  const sw = (W - 240 - gap * (segs - 1)) / segs;
  ctx.fillStyle = C.gold;
  for (let i = 0; i < segs; i++) ctx.fillRect(120 + i * (sw + gap), barY, sw, 34);

  // system line + the one pink thing: the cursor
  ctx.fillStyle = C.white;
  ctx.font = `400 36px ${system}`;
  const line = `{ vote at ${host} }`;
  spaced(ctx, line, 120, 1580, 0.15, 36);
  const lineW = ctx.measureText(line).width + line.length * 0.15 * 36;
  ctx.fillStyle = C.pink;
  ctx.fillRect(120 + lineW + 14, 1548, 18, 38);

  // pixel cluster from the bottom-right corner (no text behind it)
  const pal = [C.gold, C.white, C.lilac, C.gold];
  let seed = 11;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const s = 26;
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 9; x++) {
      if (rnd() < 0.9 - Math.hypot(x / 9, y / 5) * 0.9) {
        ctx.fillStyle = pal[Math.floor(rnd() * pal.length)];
        ctx.fillRect(W - 130 - (x + 1) * (s + 6), H - 210 - (y + 1) * (s + 6), s, s);
      }
    }

  // boot band footer
  const bh = 90;
  for (let x = 0; x < W; x += band.width * (bh / band.height)) ctx.drawImage(band, x, H - bh - 20, band.width * (bh / band.height), bh);

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("render failed"))), "image/png"));
}
