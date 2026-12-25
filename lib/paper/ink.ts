import type { Ribbon } from "../documents/types";
import type { Typeface } from "../store";
import { PAGE } from "./page";

/**
 * Struck type, not set type. Each character is cut once into a handful of
 * worn, unevenly inked stamps. Faults belong to the machine — this 'e' always
 * sits a hair low, that 't' always leans — with a little per-stroke wobble on top.
 */
const INK: Record<Ribbon, string> = { black: "#221d1b", blue: "#1d2947", oxblood: "#74201b" };
export const FONT_FAMILY: Record<Typeface, string> = { pica: '"Nightjar Pica"', elite: '"Nightjar Elite"' };
const FONT_SCALE: Record<Typeface, number> = { pica: 1 / 0.6, elite: 1 / 0.6055 };
const VARIANTS = 5;

export const hash = (a: number, b = 0, c = 0): number => {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
};

let ribbonWeave: HTMLCanvasElement | null = null;
function weave(): HTMLCanvasElement {
  if (ribbonWeave) return ribbonWeave;
  const S = 256;
  const c = canvas(S, S);
  const g = c.getContext("2d")!;
  const im = g.createImageData(S, S);
  const cell = (x: number, y: number, k: number, s: number) => {
    const fx = x / k, fy = y / k;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const n = S / k;
    const u = fx - x0, v = fy - y0;
    const a = hash(x0 % n, y0 % n, s), b = hash((x0 + 1) % n, y0 % n, s), d = hash(x0 % n, (y0 + 1) % n, s), e = hash((x0 + 1) % n, (y0 + 1) % n, s);
    const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    return a + (b - a) * su + (d - a) * sv + (a - b - d + e) * su * sv;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const blot = cell(x, y, 16, 1) * 0.55 + cell(x, y, 8, 2) * 0.3 + cell(x, y, 2, 3) * 0.35;
    const thread = (Math.sin(x * 1.9) + Math.sin(y * 1.9)) * 0.06;
    const v = Math.max(0, Math.min(1, (blot + thread - 0.5) * 2.1));
    im.data[(y * S + x) * 4 + 3] = v * 255;
  }
  g.putImageData(im, 0, 0);
  return (ribbonWeave = c);
}

export class InkSet {
  readonly cellW: number;
  readonly cellH: number;
  readonly baseline: number;
  private stamps = new Map<string, HTMLCanvasElement>();

  constructor(readonly ppi: number, readonly face: Typeface, readonly ribbon: Ribbon) {
    this.cellW = Math.ceil(PAGE.pitch * ppi * 2.1);
    this.cellH = Math.ceil(0.36 * ppi);
    this.baseline = Math.round(0.245 * ppi);
  }

  private stamp(ch: string, variant: number): HTMLCanvasElement {
    const key = ch + variant;
    const hit = this.stamps.get(key);
    if (hit) return hit;
    const c = canvas(this.cellW, this.cellH);
    const g = c.getContext("2d")!;
    const px = PAGE.pitch * this.ppi * FONT_SCALE[this.face];
    const code = ch.codePointAt(0) ?? 0;
    g.font = `${px}px ${FONT_FAMILY[this.face]}, "Courier New", monospace`;
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    // machine faults, fixed per letter; stroke wobble, fixed per variant
    const dx = (hash(code, 11) - 0.5) * 0.009 * this.ppi + (hash(code, variant, 3) - 0.5) * 0.007 * this.ppi;
    const dy = (hash(code, 23) - 0.5) * 0.014 * this.ppi + (hash(code, variant, 5) - 0.5) * 0.008 * this.ppi;
    const tilt = (hash(code, 37) - 0.5) * 0.034 + (hash(code, variant, 7) - 0.5) * 0.014;
    g.save();
    g.translate(this.cellW / 2 + dx, this.baseline + dy);
    g.rotate(tilt);
    g.fillStyle = g.strokeStyle = INK[this.ribbon];
    g.lineJoin = "round";
    // ink creeps outward along the fibres
    g.globalAlpha = 0.34;
    g.lineWidth = px * 0.062;
    g.strokeText(ch, 0, 0);
    g.globalAlpha = 0.94;
    g.lineWidth = px * 0.018;
    g.strokeText(ch, 0, 0);
    g.fillText(ch, 0, 0);
    g.restore();
    // ribbon cloth and uneven strike lift ink back out
    g.globalCompositeOperation = "destination-out";
    g.globalAlpha = 0.34 + 0.22 * hash(code, variant, 9);
    const ox = hash(code, variant, 13) * 160, oy = hash(code, variant, 17) * 160;
    g.drawImage(weave(), -ox, -oy);
    const ang = hash(code, 41) * Math.PI * 2;
    const r = this.cellW * 0.32;
    const grad = g.createLinearGradient(this.cellW / 2 - Math.cos(ang) * r, this.baseline * 0.7 - Math.sin(ang) * r, this.cellW / 2 + Math.cos(ang) * r, this.baseline * 0.7 + Math.sin(ang) * r);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(0.55, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(0,0,0,0.3)");
    g.globalAlpha = 1;
    g.fillStyle = grad;
    g.fillRect(0, 0, this.cellW, this.cellH);
    this.stamps.set(key, c);
    return c;
  }

  /** Strike `ch` at a column centre `x` and `baseline`, both in pixels. */
  strike(g: CanvasRenderingContext2D, ch: string, x: number, baseline: number, seed: number, strength = 1) {
    if (ch === " " || ch === "\u00a0" || ch === "\t") return;
    const s = this.stamp(ch, Math.floor(hash(seed, 1) * VARIANTS));
    g.globalAlpha = strength * (0.8 + 0.2 * hash(seed, 2));
    g.drawImage(s, Math.round(x - this.cellW / 2), Math.round(baseline - this.baseline + (hash(seed, 4) - 0.5) * 0.006 * this.ppi));
    g.globalAlpha = 1;
  }
}

const sets = new Map<string, InkSet>();
export function inkSet(ppi: number, face: Typeface, ribbon: Ribbon): InkSet {
  const key = `${ppi}|${face}|${ribbon}`;
  let s = sets.get(key);
  if (!s) {
    if (sets.size > 8) sets.delete(sets.keys().next().value!);
    sets.set(key, (s = new InkSet(ppi, face, ribbon)));
  }
  return s;
}

/** Type must be on hand before anything is cut into stamps. */
export async function typeReady(): Promise<void> {
  if (!document.fonts?.load) return;
  await Promise.race([
    Promise.all(Object.values(FONT_FAMILY).map((f) => document.fonts.load(`40px ${f}`, "Aéč"))).catch(() => undefined),
    new Promise((r) => setTimeout(r, 4000)),
  ]);
}
