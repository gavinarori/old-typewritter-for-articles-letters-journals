import test from "node:test";
import assert from "node:assert/strict";
import { wrap, layoutDocument, locate, linesOnPage, indexAt, placeLine } from "../lib/engine/layout.ts";
import { TypingEngine, type EngineEvent } from "../lib/engine/TypingEngine.ts";
import { countWords, readingMinutes } from "../lib/documents/stats.ts";

const meta = { id: "a", title: "To Wanjiru", type: "letter" as const, createdAt: Date.UTC(1947, 2, 3), ribbon: "black" as const };

test("wrapping loses nothing and never overruns the margin", () => {
  const src = "It rained all evening, and the gutters kept their own time. ".repeat(30) + "\n\nsupercalifragilistic".repeat(3) + "x".repeat(140) + "   ";
  const lines = wrap(src, 52);
  let at = 0;
  for (const l of lines) {
    assert.equal(l.start, at);
    assert.ok(src.slice(l.start, l.end).trimEnd().length <= 52);
    at = l.end + (l.hard ? 1 : 0);
  }
  assert.equal(at, src.length);
});

test("an empty document still has one line; a trailing return opens another", () => {
  assert.equal(wrap("").length, 1);
  assert.equal(wrap("a\n").length, 2);
});

test("pages partition the lines", () => {
  const l = layoutDocument("line\n".repeat(200), meta, "manuscript");
  let n = 0;
  for (let p = 0; p < l.pageCount; p++) {
    const [a, b] = linesOnPage(l, p);
    assert.equal(a, n);
    n = b;
    assert.deepEqual(placeLine(l, a), { page: p, row: p === 0 ? l.head.length : 0 });
  }
  assert.equal(n, l.lines.length);
});

test("caret position and click position agree", () => {
  const text = "The quick brown fox jumps over the lazy dog and then keeps going for a while.\nSecond.";
  const l = layoutDocument(text, meta, "manuscript");
  for (let i = 0; i <= text.length; i++) {
    const p = locate(l, i);
    assert.equal(indexAt(l, p.page, p.row, p.col), i);
  }
});

test("the engine names each keystroke correctly", () => {
  const e = new TypingEngine();
  const seen: EngineEvent["type"][] = [];
  e.load(meta, "");
  e.on((ev) => seen.push(ev.type));
  const type = (s: string) => { const v = e.text + s; e.input(v, v.length, v.length); };
  type("H"); type(" "); type("\n");
  e.input(e.text.slice(0, -1), 2, 2);
  assert.deepEqual(seen, ["strike", "space", "return", "erase"]);
  seen.length = 0;
  for (const c of "a".repeat(49)) type(c);
  assert.ok(seen.includes("bell"));
  seen.length = 0;
  for (const c of "aaaaaaaa") type(c);
  assert.ok(seen.includes("return"), "overrunning the margin returns the carriage");
  seen.length = 0;
  type("a whole pasted paragraph");
  assert.deepEqual(seen, ["bulk"]);
});

test("repeated letters in the middle of a word diff at the caret", () => {
  const e = new TypingEngine();
  e.load(meta, "bookkeeper");
  const got: EngineEvent[] = [];
  e.on((ev) => got.push(ev));
  e.input("boookkeeper", 3, 3);
  assert.deepEqual(got[0], { type: "strike", char: "o" });
});

test("counts", () => {
  assert.equal(countWords("Don't — stop; it's 5.30 o’clock, re-read."), 6);
  assert.equal(readingMinutes(10), 1);
  assert.equal(readingMinutes(900), 4);
});

test("a novel-length document lays out inside a frame", () => {
  const text = "It rained all evening, and the gutters kept their own time.\n".repeat(5000);
  const t = performance.now();
  layoutDocument(text, meta, "manuscript");
  assert.ok(performance.now() - t < 60);
});
