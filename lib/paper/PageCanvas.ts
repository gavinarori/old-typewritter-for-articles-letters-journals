import type { Ribbon } from "../documents/types";
import type { Layout } from "../engine/layout";
import { linesOnPage } from "../engine/layout";
import type { Typeface } from "../store";
import { hash, inkSet } from "./ink";
import { baselineOf, LEFT_MARGIN, LINE_HEIGHT, PAGE, type Spacing } from "./page";
import { asset } from "../assets";

export interface PageStyle {
  face: Typeface;
  ribbon: Ribbon;
  spacing: Spacing;
}

/** One row of type as it should appear on the sheet. */
interface Row {
  key: string;
  baseline: number;
  runs: { col: number; text: string; underline?: boolean }[];
  sel: [number, number] | null;
}

let fibre: Promise<HTMLImageElement | null> | null = null;
export function paperStock(): Promise<HTMLImageElement | null> {
  return (fibre ??= new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = asset("textures/paper.webp");
  }));
}

/** Aged stock: fibre, a browned edge, and the odd fox mark. */
export function paintPaper(g: CanvasRenderingContext2D, w: number, h: number, stock: HTMLImageElement | null, seed: number) {
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
  g.fillStyle = "#e9ddc1";
  g.fillRect(0, 0, w, h);
  if (stock) {
    const s = (w / PAGE.width) * 5.1;
    const ox = -hash(seed, 1) * s, oy = -hash(seed, 2) * s;
    for (let y = oy; y < h; y += s) for (let x = ox; x < w; x += s) g.drawImage(stock, x, y, s + 1, s + 1);
  }
  g.globalCompositeOperation = "multiply";
  const m = w * 0.13;
  const edge = (x0: number, y0: number, x1: number, y1: number, a: number) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, `rgba(168,124,66,${a})`);
    gr.addColorStop(0.25, `rgba(196,160,104,${a * 0.42})`);
    gr.addColorStop(1, "rgba(226,204,160,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  };
  edge(0, 0, m, 0, 0.34);
  edge(w, 0, w - m, 0, 0.4);
  edge(0, 0, 0, m, 0.36);
  edge(0, h, 0, h - m, 0.42);
  for (let i = 0; i < 16; i++) {
    const x = hash(seed, i, 3) * w, y = hash(seed, i, 4) * h, r = (0.012 + hash(seed, i, 5) ** 3 * 0.08) * (w / PAGE.width);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(150,104,52,${0.1 + 0.2 * hash(seed, i, 6)})`);
    gr.addColorStop(1, "rgba(150,104,52,0)");
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = "source-over";
}

export interface Dirty { x: number; y: number; w: number; h: number }

export function runningHead(title: string, page: number): { col: number; text: string }[] {
  const no = String(page + 1);
  const t = title.length > 34 ? `${title.slice(0, 33).trimEnd()}…` : title;
  return t ? [{ col: 0, text: t }, { col: PAGE.cols - no.length, text: no }] : [{ col: Math.floor((PAGE.cols - no.length) / 2), text: no }];
}

/**
 * A typed sheet on a canvas. Knows what is already on the paper and touches
 * only the rows that changed, so one keystroke repaints one letter.
 */
export class PageCanvas {
  readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private bg: HTMLCanvasElement | null = null;
  private rows = new Map<number, Row>();
  private sheet = "";
  private ghosts = new Map<number, Map<number, string>>();

  constructor(readonly ppi: number, private readonly stock: HTMLImageElement | null, private readonly keepBackground = true) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = Math.round(PAGE.width * ppi);
    this.canvas.height = Math.round(PAGE.height * ppi);
    this.g = this.canvas.getContext("2d")!;
  }

  /** Leave the faint trace an eraser leaves. */
  smudge(row: number, col: number, ch: string) {
    if (ch === " " || ch === "\n") return;
    let r = this.ghosts.get(row);
    if (!r) this.ghosts.set(row, (r = new Map()));
    r.set(col, ch);
  }
  clearGhosts() { this.ghosts.clear(); }

  /** Paint page `page`. Returns the changed region, `"all"`, or null. */
  draw(layout: Layout, text: string, title: string, page: number, style: PageStyle, sel: [number, number] | null, sheetId: string): Dirty | "all" | null {
    const seed = Math.floor(hash(page + 1, sheetId.length, sheetId.charCodeAt(sheetId.length - 1) || 0) * 1e6);
    const key = `${sheetId}|${page}|${style.face}|${style.ribbon}|${style.spacing}`;
    const want = this.compose(layout, text, title, page, style, sel);
    if (key !== this.sheet) {
      this.sheet = key;
      this.ghosts.clear();
      this.rows.clear();
      this.repaintBackground(seed);
      for (const [n, r] of want) this.paintRow(n, r, style, 0);
      this.rows = want;
      return "all";
    }
    let dirty: Dirty | null = null;
    const touch = (x: number, y: number, w: number, h: number) => {
      if (!dirty) dirty = { x, y, w, h };
      else {
        const x1 = Math.max(dirty.x + dirty.w, x + w), y1 = Math.max(dirty.y + dirty.h, y + h);
        dirty.x = Math.min(dirty.x, x); dirty.y = Math.min(dirty.y, y);
        dirty.w = x1 - dirty.x; dirty.h = y1 - dirty.y;
      }
    };
    const W = this.canvas.width;
    const lh = LINE_HEIGHT[style.spacing] * this.ppi;
    const numbers = new Set([...want.keys(), ...this.rows.keys()]);
    for (const n of numbers) {
      const a = this.rows.get(n);
      const b = want.get(n);
      if (a && b && a.key === b.key) continue;
      const base = (a ?? b)!.baseline * this.ppi;
      const top = Math.floor(base - lh * 0.79), hgt = Math.ceil(lh);
      const appended = a && b && !a.sel && !b.sel && a.runs.length === 1 && b.runs.length === 1 && !b.runs[0].underline && a.runs[0].col === b.runs[0].col && b.runs[0].text.startsWith(a.runs[0].text);
      if ((appended || (!a && b && !b.sel && !this.ghosts.has(n))) && b) {
        const from = appended ? a!.runs[0].text.length : 0;
        this.paintRow(n, b, style, from);
        const x0 = (LEFT_MARGIN + ((b.runs[0]?.col ?? 0) + from - 1) * PAGE.pitch) * this.ppi;
        touch(Math.max(0, Math.floor(x0)), top - 4, Math.min(W, Math.ceil(((b.runs[0]?.text.length ?? 0) - from + 2) * PAGE.pitch * this.ppi)), hgt + 8);
        continue;
      }
      if (this.bg) this.g.drawImage(this.bg, 0, top, W, hgt, 0, top, W, hgt);
      else { this.repaintBackground(seed); }
      if (b) this.paintRow(n, b, style, 0);
      else if (this.ghosts.has(n)) this.paintGhosts(n, base, style, 0);
      touch(0, top, W, hgt);
    }
    this.rows = want;
    return dirty;
  }

  private repaintBackground(seed: number) {
    const { width: w, height: h } = this.canvas;
    if (!this.keepBackground) return paintPaper(this.g, w, h, this.stock, seed);
    this.bg ??= Object.assign(document.createElement("canvas"), { width: w, height: h });
    paintPaper(this.bg.getContext("2d")!, w, h, this.stock, seed);
    this.g.drawImage(this.bg, 0, 0);
  }

  private compose(l: Layout, text: string, title: string, page: number, style: PageStyle, sel: [number, number] | null): Map<number, Row> {
    const out = new Map<number, Row>();
    const add = (n: number, baseline: number, runs: Row["runs"], s: Row["sel"]) => {
      const key = runs.map((r) => `${r.col}:${r.underline ? "_" : ""}${r.text}`).join("|") + (s ? `#${s[0]}-${s[1]}` : "");
      if (runs.some((r) => r.text.trim()) || s) out.set(n, { key, baseline, runs, sel: s });
    };
    const headRows = page === 0 ? l.head.length : 0;
    if (page === 0) l.head.forEach((h, i) => h && add(i, baselineOf(i, style.spacing), h, null));
    else add(-1, PAGE.runningHead, runningHead(title.trim(), page), null);
    const [from, to] = linesOnPage(l, page);
    for (let i = from; i < to; i++) {
      const ln = l.lines[i];
      const row = headRows + i - from;
      let s: Row["sel"] = null;
      if (sel && sel[0] < ln.end + (ln.hard ? 1 : 0) && sel[1] > ln.start) s = [Math.max(sel[0], ln.start) - ln.start, Math.min(sel[1], ln.end) - ln.start + (sel[1] > ln.end && ln.hard ? 0.5 : 0)];
      add(row, baselineOf(row, style.spacing), [{ col: 0, text: text.slice(ln.start, Math.min(ln.end, ln.start + PAGE.cols + 1)) }], s);
    }
    return out;
  }

  private paintRow(n: number, r: Row, style: PageStyle, from: number) {
    const ink = inkSet(this.ppi, style.face, style.ribbon);
    const g = this.g;
    const y = r.baseline * this.ppi;
    const p = PAGE.pitch * this.ppi;
    const x0 = LEFT_MARGIN * this.ppi;
    if (r.sel) {
      g.fillStyle = "rgba(120,84,40,0.24)";
      g.fillRect(x0 + r.sel[0] * p, y - 0.17 * this.ppi, Math.max(0.35, r.sel[1] - r.sel[0]) * p, 0.225 * this.ppi);
    }
    this.paintGhosts(n, y, style, from ? Infinity : 0, r.runs[0]);
    for (const run of r.runs) {
      let i = 0;
      for (const ch of run.text) {
        if (i >= from) {
          const x = x0 + (run.col + i + 0.5) * p;
          const seed = (n + 2) * 131 + run.col + i;
          ink.strike(g, ch, x, y, seed);
          if (run.underline && (ch !== " " || true)) ink.strike(g, "_", x, y + 0.012 * this.ppi, seed + 7);
        }
        i += ch.length;
      }
    }
  }

  private paintGhosts(n: number, y: number, style: PageStyle, from: number, run?: Row["runs"][number]) {
    const gh = this.ghosts.get(n);
    if (!gh || from === Infinity) return;
    const ink = inkSet(this.ppi, style.face, style.ribbon);
    for (const [col, ch] of gh) {
      if (run?.text[col] && run.text[col] !== " ") { if (run.text[col] === ch) gh.delete(col); continue; }
      ink.strike(this.g, ch, (LEFT_MARGIN + (col + 0.5) * PAGE.pitch) * this.ppi, y, col * 31 + n, 0.085);
    }
  }
}
