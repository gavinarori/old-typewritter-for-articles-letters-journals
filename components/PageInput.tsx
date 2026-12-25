"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { audio } from "@/lib/audio/AudioDesk";
import { KEYS } from "@/lib/engine/keyboard";
import type { Motion } from "@/lib/engine/TypingEngine";
import type { Machine } from "@/lib/scene/machine";
import { engine, useDesk } from "@/lib/store";

export interface PageInputHandle {
  focus: () => void;
  place: (index: number) => void;
  tap: (key: number) => void;
  lineReturn: () => void;
}

const VERTICAL: Record<string, Motion> = { ArrowUp: "up", ArrowDown: "down", Home: "home", End: "end", PageUp: "pageup", PageDown: "pagedown" };

/**
 * The ear of the machine. Text enters through a real, invisible text field so
 * that undo, paste, dead keys, input methods, phone keyboards and screen
 * readers all behave; what it hears is typed onto the paper by the engine.
 */
export const PageInput = forwardRef<PageInputHandle, { machine: Machine; onFirstKey: () => void; onLeave: () => void }>(function PageInput({ machine, onFirstKey, onLeave }, ref) {
  const el = useRef<HTMLTextAreaElement>(null);
  const once = useRef(false);
  const lock = useRef(false);

  const sync = () => {
    const t = el.current!;
    const back = t.selectionDirection === "backward";
    engine.input(t.value, back ? t.selectionEnd : t.selectionStart, back ? t.selectionStart : t.selectionEnd);
  };
  const insert = (s: string) => {
    const t = el.current!;
    t.focus({ preventScroll: true });
    // execCommand keeps the browser's own undo history intact
    if (!document.execCommand("insertText", false, s)) {
      t.setRangeText(s, t.selectionStart, t.selectionEnd, "end");
      sync();
    }
  };
  const rub = () => {
    const t = el.current!;
    t.focus({ preventScroll: true });
    if (!document.execCommand("delete")) {
      if (t.selectionStart === t.selectionEnd && t.selectionStart > 0) t.setSelectionRange(t.selectionStart - 1, t.selectionEnd);
      t.setRangeText("", t.selectionStart, t.selectionEnd, "end");
      sync();
    }
  };

  useImperativeHandle(ref, () => ({
    focus: () => el.current?.focus({ preventScroll: true }),
    place: (i) => { const t = el.current!; t.focus({ preventScroll: true }); t.setSelectionRange(i, i); engine.select(i, i); },
    lineReturn: () => insert("\n"),
    tap: (k) => {
      audio.wake();
      const key = KEYS[k];
      machine.tap(k);
      if (key.types) {
        const up = once.current || lock.current;
        once.current = false;
        machine.shiftHeld = lock.current;
        insert(key.types[up ? 1 : 0]);
      } else if (key.code === "Backspace") rub();
      else if (key.code === "Enter") insert("\n");
      else if (key.code === "Tab") insert(" ".repeat(5 - (engine.pos.col % 5)));
      else if (key.code === "CapsLock") { lock.current = !lock.current; machine.shiftHeld = lock.current; audio.shift(lock.current); }
      else { once.current = !once.current; machine.shiftHeld = once.current; audio.shift(once.current); }
    },
  }));

  useEffect(() => {
    const t = el.current!;
    const load = () => {
      t.value = engine.text;
      t.setSelectionRange(engine.text.length, engine.text.length);
    };
    load();
    const off = engine.on((e) => { if (e.type === "load") load(); });
    const sel = () => {
      if (document.activeElement !== t || t.value !== engine.text) return;
      const back = t.selectionDirection === "backward";
      engine.select(back ? t.selectionEnd : t.selectionStart, back ? t.selectionStart : t.selectionEnd);
    };
    document.addEventListener("selectionchange", sel);
    return () => { off(); document.removeEventListener("selectionchange", sel); };
  }, []);

  return (
    <textarea
      ref={el} aria-label="The page in the typewriter" aria-describedby="page-help" spellCheck={false} autoComplete="off" autoCapitalize="sentences" data-gramm="false" data-lt-active="false"
      className="pointer-events-none absolute left-1/2 top-1/2 h-8 w-8 resize-none overflow-hidden text-[16px] opacity-0"
      onInput={() => { onFirstKey(); sync(); }}
      onKeyDown={(e) => {
        audio.wake();
        if (e.key === "Escape") { e.preventDefault(); onLeave(); return; }
        if (e.metaKey || e.ctrlKey || e.altKey) { if (e.key.length === 1 || e.key.startsWith("Arrow")) return; }
        if (!e.repeat || e.key.length === 1 || e.key === "Backspace") machine.press(e.code);
        if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); insert(" ".repeat(5 - (engine.pos.col % 5))); return; }
        const m = VERTICAL[e.key];
        if (!m || e.ctrlKey || e.metaKey || e.altKey) return;
        // rows on the sheet are not rows in the hidden field, so steer by the sheet
        e.preventDefault();
        const to = engine.target(m);
        const from = e.shiftKey ? engine.selStart : to;
        const t = e.currentTarget;
        t.setSelectionRange(Math.min(from, to), Math.max(from, to), to < from ? "backward" : "forward");
        engine.select(from, to);
      }}
      onKeyUp={(e) => { machine.release(e.code); if (e.key === "Meta") machine.releaseAll(); }}
      onBlur={() => machine.releaseAll()}
    />
  );
});
