import type { DocMeta } from "../documents/types";
import type { Spacing } from "../paper/page.ts";
import { PAGE } from "../paper/page.ts";
import { columnIndex, layoutDocument, locate, type Layout, type Position } from "./layout.ts";

export type EngineEvent =
  | { type: "load" }
  | { type: "strike"; char: string }
  | { type: "space" }
  | { type: "erase"; char: string; atEnd: boolean }
  | { type: "return"; soft: boolean; from: Position; to: Position }
  | { type: "bulk"; inserted: number }
  | { type: "caret" }
  | { type: "relayout" }
  | { type: "bell" };

export type Motion = "up" | "down" | "home" | "end" | "pageup" | "pagedown";
type Listener = (e: EngineEvent, engine: TypingEngine) => void;

const BELL_AT = PAGE.cols - 7;

/**
 * The document as the machine sees it. It owns no pixels and no React state:
 * the scene, the sound and the autosave all listen to it. Keystrokes therefore
 * never cause a component to render.
 */
export class TypingEngine {
  text = "";
  selStart = 0;
  selEnd = 0;
  spacing: Spacing = "manuscript";
  meta: Pick<DocMeta, "id" | "title" | "type" | "createdAt" | "ribbon">;
  layout: Layout;
  pos: Position;
  /** Bumps whenever text changes, for cheap change detection. */
  revision = 0;

  private listeners = new Set<Listener>();
  private goalCol: number | null = null;

  constructor() {
    this.meta = { id: "", title: "", type: "note", createdAt: 0, ribbon: "black" };
    this.layout = layoutDocument("", this.meta, this.spacing);
    this.pos = locate(this.layout, 0);
  }

  on(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(e: EngineEvent) {
    for (const fn of this.listeners) fn(e, this);
  }

  load(meta: TypingEngine["meta"], text: string) {
    this.meta = { ...meta };
    this.text = text;
    this.selStart = this.selEnd = text.length;
    this.revision++;
    this.relayout();
    this.emit({ type: "load" });
  }

  setMeta(meta: TypingEngine["meta"]) {
    this.meta = { ...meta };
    this.relayout();
    this.emit({ type: "relayout" });
  }

  setSpacing(s: Spacing) {
    if (s === this.spacing) return;
    this.spacing = s;
    this.relayout();
    this.emit({ type: "relayout" });
  }

  private relayout() {
    this.layout = layoutDocument(this.text, this.meta, this.spacing);
    this.pos = locate(this.layout, this.selEnd);
  }

  /** The hidden input reports its whole value; work out what actually happened. */
  input(value: string, selStart: number, selEnd: number) {
    const prev = this.text;
    if (value === prev) return this.select(selStart, selEnd);
    const max = Math.min(prev.length, value.length);
    let a = 0;
    // start the comparison near the caret when we can: edits are local
    while (a < max && prev.charCodeAt(a) === value.charCodeAt(a)) a++;
    if (a > selEnd) a = selEnd;
    let b = 0;
    while (b < max - a && prev.charCodeAt(prev.length - 1 - b) === value.charCodeAt(value.length - 1 - b)) b++;
    const inserted = value.slice(a, value.length - b);
    const removed = prev.slice(a, prev.length - b);

    const from = this.pos;
    this.text = value;
    this.selStart = selStart;
    this.selEnd = selEnd;
    this.goalCol = null;
    this.revision++;
    this.relayout();
    const to = this.pos;

    if (inserted.length > 3 || (inserted && removed.length > 1)) {
      this.emit({ type: "bulk", inserted: inserted.length });
      return;
    }
    if (!inserted) {
      this.emit({ type: "erase", char: removed.length === 1 ? removed : "", atEnd: a === value.length });
      return;
    }
    for (const char of inserted) {
      if (char === "\n") this.emit({ type: "return", soft: false, from, to });
      else {
        if (to.line > from.line && !inserted.includes("\n")) this.emit({ type: "return", soft: true, from, to });
        this.emit(char === " " || char === "\t" ? { type: "space" } : { type: "strike", char });
      }
    }
    if (to.line === from.line && from.col < BELL_AT && to.col >= BELL_AT) this.emit({ type: "bell" });
  }

  select(selStart: number, selEnd: number) {
    if (selStart === this.selStart && selEnd === this.selEnd) return;
    this.selStart = selStart;
    this.selEnd = selEnd;
    this.goalCol = null;
    this.pos = locate(this.layout, selEnd);
    this.emit({ type: "caret" });
  }

  /** Where the caret would land for a vertical or line motion on the sheet. */
  target(motion: Motion): number {
    const { line, col } = this.pos;
    const goal = this.goalCol ?? col;
    const last = this.layout.lines.length - 1;
    let to = line;
    let c = goal;
    if (motion === "home") c = 0;
    else if (motion === "end") c = Infinity;
    else {
      if (motion === "up") to = line - 1;
      if (motion === "down") to = line + 1;
      if (motion === "pageup") to = line - this.layout.rows;
      if (motion === "pagedown") to = line + this.layout.rows;
      if (to < 0) return 0;
      if (to > last) return this.text.length;
    }
    const index = columnIndex(this.layout, to, c);
    if (motion !== "home" && motion !== "end") queueMicrotask(() => (this.goalCol = goal));
    return index;
  }

  get hasSelection() {
    return this.selStart !== this.selEnd;
  }
}
