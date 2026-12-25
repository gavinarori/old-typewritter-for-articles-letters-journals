"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { countChars, countWords } from "@/lib/documents/stats";
import { displayTitle } from "@/lib/documents/types";
import { currentDoc, engine, useDesk, type Panel, type SaveState } from "@/lib/store";
import { DetailsPanel, LampPanel, NewPanel, SettingsPanel, SoundPanel, WindowPanel } from "./panels";
import { BuyMeCoffee } from "./BuyMeCoffee";

const SAVE: Record<SaveState, string> = {
  saved: "Saved", unsaved: "Unsaved changes", saving: "Saving…",
  full: "Not saved: this browser’s storage is full. Copy your text somewhere safe.",
  blocked: "Not saved: this browser is blocking storage. Copy your text before you leave.",
};

const WORDS: { id: Exclude<Panel, null | "details" | "publish">; name: string }[] = [
  { id: "new", name: "New" }, { id: "window", name: "Window" }, { id: "lamp", name: "Lamp" }, { id: "sound", name: "Sound" }, { id: "settings", name: "Settings" },
];

/** Counts, refreshed a few times a second at most. */
export function useCounts() {
  const [c, set] = useState({ words: 0, chars: 0, page: 1, pages: 1 });
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const read = () => { t = null; set({ words: countWords(engine.text), chars: countChars(engine.text), page: engine.pos.page + 1, pages: engine.layout.pageCount }); };
    read();
    const off = engine.on(() => { t ??= setTimeout(read, 260); });
    return () => { off(); if (t) clearTimeout(t); };
  }, []);
  return c;
}

export function DeskRail({ backToPage }: { backToPage: () => void }) {
  const doc = useDesk(currentDoc);
  const { panel, setPanel, setMode, save, controlsHidden, setControlsHidden, autohide } = useDesk();
  const counts = useCounts();
  const [quiet, setQuiet] = useState(false);
  const [inside, setInside] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);

  // words fade once the typing starts and come back with the hand on the mouse
  useEffect(() => {
    let run = 0;
    let px = 0, py = 0;
    const off = engine.on((e) => { if (e.type === "strike" || e.type === "space") { if (++run === 5) setQuiet(true); } });
    const wake = (e: PointerEvent) => {
      if (Math.abs(e.clientX - px) + Math.abs(e.clientY - py) < 5) return;
      px = e.clientX; py = e.clientY; run = 0;
      setQuiet(false);
    };
    window.addEventListener("pointermove", wake, { passive: true });
    window.addEventListener("pointerdown", wake, { passive: true });
    return () => { off(); window.removeEventListener("pointermove", wake); window.removeEventListener("pointerdown", wake); };
  }, []);

  useEffect(() => {
    if (!panel) return;
    const close = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!box.current?.contains(t)) setPanel(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setPanel(null);
      backToPage();
    };
    const id = setTimeout(() => window.addEventListener("pointerdown", close));
    window.addEventListener("keydown", esc, true);
    return () => { clearTimeout(id); window.removeEventListener("pointerdown", close); window.removeEventListener("keydown", esc, true); };
  }, [panel, setPanel, backToPage]);

  useEffect(() => {
    if (panel && panel !== "new") plate.current?.focus({ preventScroll: true });
  }, [panel]);

  const trouble = save === "full" || save === "blocked";
  const hide = !panel && !inside && autohide && quiet;
  const fade = `transition-opacity duration-700 ${hide ? "pointer-events-none opacity-0" : "opacity-100"}`;

  if (controlsHidden) {
    return (
      <div className={`no-print absolute right-3 top-2 z-20 ${quiet ? "opacity-0" : "opacity-60"} transition-opacity duration-700 focus-within:opacity-100 hover:opacity-100`}>
        <button type="button" className="word rail" onClick={() => setControlsHidden(false)}>Show controls</button>
      </div>
    );
  }

  return (
    <div ref={box} className="no-print" onFocus={() => setInside(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setInside(false); }}>
      <div className={`rail-scrim pointer-events-none absolute inset-x-0 top-0 z-10 h-24 ${fade}`} />
      <header className={`rail absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-x-4 px-3 pt-2 sm:px-5 ${fade}`}>
        <button type="button" aria-expanded={panel === "details"} className="word max-w-full truncate !text-[21px] italic sm:max-w-[44vw]" onClick={() => setPanel("details")} title="Title, kind, ribbon and tags">
          {doc ? displayTitle(doc) : "Nightjar"}
        </button>
        <nav aria-label="Desk" className="-mx-1 flex max-w-full overflow-x-auto [scrollbar-width:none]">
          <button type="button" className="word" aria-expanded={panel === "new"} onClick={() => setPanel("new")}>New</button>
          <button type="button" className="word" onClick={() => setMode("library")}>Library</button>
          {WORDS.slice(1).map((w) => (
            <button key={w.id} type="button" className="word" aria-expanded={panel === w.id} onClick={() => setPanel(w.id)}>{w.name}</button>
          ))}
          <button type="button" className="word" onClick={() => setControlsHidden(true)}>Hide</button>
          <button type="button" className="word !text-[#f0cb84] max-sm:order-first" onClick={() => setMode("read")}>Finish and read</button>
        </nav>
      </header>

      <AnimatePresence>
        {panel && panel !== "publish" && (
          <motion.div
            key={panel} ref={plate} tabIndex={-1} role="dialog" aria-label={panel === "details" ? "About this page" : WORDS.find((w) => w.id === panel)?.name}
            className={`plate scroller absolute top-[62px] z-30 max-h-[calc(100dvh-84px)] w-[min(352px,calc(100vw-24px))] p-6 !outline-none max-sm:top-[100px] max-sm:max-h-[calc(100dvh-120px)] ${panel === "details" ? "left-3 sm:left-6" : "right-3 sm:right-6"}`}
            initial={{ opacity: 0, y: -10, rotate: panel === "details" ? 0.4 : -0.4 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }} transition={{ type: "spring", stiffness: 420, damping: 30 }}
          >
            {panel === "new" && <NewPanel />}
            {panel === "window" && <WindowPanel />}
            {panel === "lamp" && <LampPanel />}
            {panel === "sound" && <SoundPanel />}
            {panel === "settings" && <SettingsPanel />}
            {panel === "details" && <DetailsPanel live={counts} />}
          </motion.div>
        )}
      </AnimatePresence>

      <footer className={`rail pointer-events-none absolute bottom-2 left-3 z-20 flex max-w-[92vw] flex-wrap gap-x-4 px-2 text-[16px] text-ivory sm:left-5 ${trouble ? "" : fade}`}>
        <span>{counts.words.toLocaleString("en")} {counts.words === 1 ? "word" : "words"}</span>
        <span>{counts.pages > 1 ? `Sheet ${counts.page} of ${counts.pages}` : "Sheet 1"}</span>
        <span className={trouble ? "text-[#f2b08a]" : "text-dim"}>{SAVE[save]}</span>
      </footer>
      <BuyMeCoffee className={fade} />
    </div>
  );
}
