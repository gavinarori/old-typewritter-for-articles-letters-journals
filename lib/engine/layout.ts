import type { DocMeta } from "../documents/types";
import { longDate, weekdayDate } from "../documents/stats.ts";
import { PAGE, rowsPerPage, type Spacing } from "../paper/page.ts";

/** One typed line. `start`/`end` index into the document text. */
export interface Line {
  start: number;
  end: number;
  /** True when the line ended because the writer pressed return. */
  hard: boolean;
}

export interface HeadRow {
  col: number;
  text: string;
  underline?: boolean;
}

export interface Layout {
  lines: Line[];
  /** Heading rows at the top of page one, including blank spacers (null). */
  head: (HeadRow[] | null)[];
  rows: number;
  pageCount: number;
}

export interface Position {
  line: number;
  page: number;
  /** Row on the physical page, heading rows included. */
  row: number;
  col: number;
}

/** Greedy wrap. Spaces may hang past the margin, exactly as they do on paper. */
export function wrap(text: string, cols: number = PAGE.cols): Line[] {
  const out: Line[] = [];
  let p = 0;
  for (;;) {
    let nl = text.indexOf("\n", p);
    const last = nl === -1;
    if (last) nl = text.length;
    let start = p;
    while (nl - start > cols) {
      let i = start;
      let brk = -1;
      // the furthest space whose word fits; trailing spaces are allowed to hang
      const limit = start + cols;
      for (i = limit; i > start; i--) {
        if (text.charCodeAt(i) === 32) { brk = i + 1; break; }
        if (text.charCodeAt(i - 1) === 45 && i - 1 > start && i <= limit) { brk = i; break; }
      }
      if (brk === -1) brk = limit;
      while (brk < nl && text.charCodeAt(brk) === 32) brk++;
      if (brk >= nl) break;
      out.push({ start, end: brk, hard: false });
      start = brk;
    }
    out.push({ start, end: nl, hard: !last });
    if (last) return out;
    p = nl + 1;
  }
}

function centred(text: string, underline = false): HeadRow[] {
  return [{ col: Math.max(0, Math.floor((PAGE.cols - text.length) / 2)), text, underline }];
}

function wrapTitle(title: string, width: number): string[] {
  return wrap(title, width).map((l) => title.slice(l.start, l.end).trim());
}

/** What the machine types for you before you begin. */
export function composeHead(doc: Pick<DocMeta, "title" | "type" | "createdAt">): (HeadRow[] | null)[] {
  const title = doc.title.trim().replace(/\s+/g, " ");
  const date = longDate(doc.createdAt);
  const right = (t: string): HeadRow => ({ col: PAGE.cols - t.length, text: t });
  switch (doc.type) {
    case "letter": {
      const rows: (HeadRow[] | null)[] = [[right(date)], null];
      if (title) rows.push(...wrapTitle(title, PAGE.cols).map((t) => [{ col: 0, text: t }]), null);
      return rows;
    }
    case "journal": {
      const rows: (HeadRow[] | null)[] = [[{ col: 0, text: weekdayDate(doc.createdAt), underline: true }]];
      if (title) rows.push(...wrapTitle(title, PAGE.cols).map((t) => [{ col: 0, text: t }]));
      rows.push(null);
      return rows;
    }
    case "note":
      return title ? [...wrapTitle(title, 32).map((t, i) => (i === 0 ? [{ col: 0, text: t, underline: true }, right(date)] : [{ col: 0, text: t, underline: true }])), null] : [];
    default: {
      const rows: (HeadRow[] | null)[] = [];
      if (title) rows.push(null, ...wrapTitle(title.toUpperCase(), 40).map((t) => centred(t)));
      rows.push(centred(date), null);
      return rows;
    }
  }
}

export function layoutDocument(text: string, doc: Pick<DocMeta, "title" | "type" | "createdAt">, spacing: Spacing): Layout {
  const lines = wrap(text);
  const head = composeHead(doc);
  const rows = rowsPerPage(spacing);
  const first = rows - head.length;
  const pageCount = lines.length <= first ? 1 : 1 + Math.ceil((lines.length - first) / rows);
  return { lines, head, rows, pageCount };
}

/** Index range of lines on a page: [from, to). */
export function linesOnPage(l: Layout, page: number): [number, number] {
  const first = l.rows - l.head.length;
  if (page === 0) return [0, Math.min(first, l.lines.length)];
  const from = first + (page - 1) * l.rows;
  return [from, Math.min(from + l.rows, l.lines.length)];
}

export function placeLine(l: Layout, line: number): { page: number; row: number } {
  const first = l.rows - l.head.length;
  if (line < first) return { page: 0, row: line + l.head.length };
  const k = line - first;
  return { page: 1 + Math.floor(k / l.rows), row: k % l.rows };
}

export function locate(l: Layout, index: number): Position {
  let lo = 0;
  let hi = l.lines.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (l.lines[mid].start <= index) lo = mid;
    else hi = mid - 1;
  }
  const { page, row } = placeLine(l, lo);
  return { line: lo, page, row, col: Math.min(index - l.lines[lo].start, PAGE.cols) };
}

/** Text index for a spot on a page, or null when the spot is in the heading. */
export function indexAt(l: Layout, page: number, row: number, col: number): number {
  const [from, to] = linesOnPage(l, page);
  const headRows = page === 0 ? l.head.length : 0;
  const line = Math.min(Math.max(from + row - headRows, from), Math.max(to - 1, from));
  return columnIndex(l, line, col);
}

export function columnIndex(l: Layout, line: number, col: number): number {
  const ln = l.lines[line];
  // on a soft-wrapped line the last index belongs to the next line
  const end = ln.hard || line === l.lines.length - 1 ? ln.end : ln.end - 1;
  return Math.min(ln.start + Math.max(col, 0), end);
}
