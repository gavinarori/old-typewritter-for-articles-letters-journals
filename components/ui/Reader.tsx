"use client";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { layoutDocument, linesOnPage, type Layout } from "@/lib/engine/layout";
import { longDate, readingTime } from "@/lib/documents/stats";
import { displayTitle, TYPE_LABEL, type DocMeta } from "@/lib/documents/types";
import { FONT_FAMILY, typeReady } from "@/lib/paper/ink";
import { baselineOf, LEFT_MARGIN, PAGE } from "@/lib/paper/page";
import { PageCanvas, paperStock, runningHead, type PageStyle } from "@/lib/paper/PageCanvas";
import { EMBEDDED } from "@/lib/assets";
import { currentDoc, engine, useDesk } from "@/lib/store";
import { PublishPanel } from "./PublishPanel";

/**
 * One finished sheet: the same struck ink as the machine makes, with real text
 * laid invisibly over it for selecting, searching, screen readers and printing.
 */
function Sheet({ layout, text, doc, page, style }: { layout: Layout; text: string; doc: DocMeta; page: number; style: PageStyle }) {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    let live = true;
    let canvas: HTMLCanvasElement | null = null;
    const el = root.current!;
    // only keep pixels for sheets near the window; a novel would not fit in memory
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !canvas) {
        void Promise.all([typeReady(), paperStock()]).then(([, stock]) => {
          if (!live || canvas) return;
          const ppi = Math.min(220, Math.max(96, Math.round((el.clientWidth / PAGE.width) * Math.min(window.devicePixelRatio || 1, 2))));
          const p = new PageCanvas(ppi, stock, false);
          p.draw(layout, text, doc.title, page, style, null, doc.id);
          canvas = p.canvas;
          host.current?.replaceChildren(canvas);
          setDrawn(true);
        });
      } else if (!e.isIntersecting && canvas) {
        canvas.width = 0;
        canvas = null;
        host.current?.replaceChildren();
        setDrawn(false);
      }
    }, { rootMargin: "120% 0px" });
    io.observe(el);
    return () => { live = false; io.disconnect(); };
  }, [layout, text, doc.title, doc.id, page, style]);

  const size = PAGE.pitch / (style.face === "pica" ? 0.5996 : 0.6055);
  const at = (col: number, baseline: number): React.CSSProperties => ({ left: `calc(var(--in) * ${LEFT_MARGIN + col * PAGE.pitch})`, top: `calc(var(--in) * ${baseline - size * 0.78})`, fontSize: `calc(var(--in) * ${size})`, fontFamily: `${FONT_FAMILY[style.face]}, monospace` });
  const [from, to] = linesOnPage(layout, page);
  const offset = page === 0 ? layout.head.length : 0;

  return (
    <div ref={root} className="sheet w-full" role="group" aria-label={`Sheet ${page + 1}`}>
      <div ref={host} aria-hidden />
      <div className={`struck ${drawn ? "" : "visible"}`}>
        {page > 0 && runningHead(doc.title.trim(), page).map((r, i) => <span key={i} style={at(r.col, PAGE.runningHead)}>{r.text}</span>)}
        {page === 0 && layout.head.map((h, i) => h?.map((r, k) => <span key={`${i}-${k}`} style={{ ...at(r.col, baselineOf(i, style.spacing)), textDecoration: r.underline ? "underline" : undefined }}>{r.text}</span>))}
        {layout.lines.slice(from, to).map((l, i) => {
          const s = text.slice(l.start, l.end);
          return s.trim() ? <span key={l.start} style={at(0, baselineOf(i + offset, style.spacing))}>{s}{l.hard ? "\n" : ""}</span> : null;
        })}
      </div>
    </div>
  );
}

export function Reader() {
  const doc = useDesk(currentDoc);
  const { setMode, panel, setPanel, typeface, spacing, movement } = useDesk();
  const back = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState(1);
  const text = engine.text;
  const trimmed = useMemo(() => text.replace(/\s+$/, ""), [text]);
  const layout = useMemo(() => (doc ? layoutDocument(trimmed, doc, spacing) : null), [doc, trimmed, spacing]);
  const style = useMemo<PageStyle>(() => ({ face: typeface, ribbon: doc?.ribbon ?? "black", spacing }), [typeface, doc?.ribbon, spacing]);

  useEffect(() => {
    back.current?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (useDesk.getState().panel) setPanel(null); else setMode("write");
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [setMode, setPanel]);

  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el || !layout) return;
    const h = el.scrollHeight / layout.pageCount;
    setSheet(Math.min(layout.pageCount, Math.max(1, Math.round((el.scrollTop + el.clientHeight * 0.35) / h + 0.5))));
  }, [layout]);

  if (!doc || !layout) return null;
  const blank = !trimmed.trim();

  return (
    <motion.section aria-label="Finished document" className="print-frame absolute inset-0 z-30 bg-[#0c0906]/72"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }} transition={{ duration: 0.55, delay: movement ? 0.25 : 0 }}>
      <header className="rail no-print absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-x-4 bg-gradient-to-b from-[#0c0906] via-[#0c0906]/80 to-transparent px-3 pb-6 pt-2 sm:px-5">
        <button ref={back} type="button" className="word" onClick={() => setMode("write")}>Back to the typewriter</button>
        <nav aria-label="Finished document" className="flex max-w-full overflow-x-auto [scrollbar-width:none]">
          <button type="button" className="word" onClick={() => setMode("library")}>Library</button>
          {!EMBEDDED && <button type="button" className="word disabled:opacity-45" disabled={blank} onClick={() => window.print()}>Print or save as PDF</button>}
          <button type="button" className="word !text-[#f0cb84]" aria-expanded={panel === "publish"} onClick={() => setPanel("publish")}>Share and publish</button>
        </nav>
      </header>

      <div ref={scroller} onScroll={onScroll} className="print-frame scroller absolute inset-0 overflow-x-hidden">
        <div className="mx-auto grid max-w-[1240px] grid-cols-[minmax(0,1fr)] gap-x-12 px-4 pb-24 pt-[124px] sm:pt-[92px] lg:grid-cols-[210px_minmax(0,740px)_210px]">
          <aside className="no-print top-[108px] h-max self-start max-lg:mb-6 lg:sticky lg:text-right">
            <h1 className="text-[28px] italic leading-[1.12] text-ivory [overflow-wrap:anywhere]">{displayTitle(doc)}</h1>
            <p className="mt-3 text-dim">{TYPE_LABEL[doc.type].one}<br className="max-lg:hidden" /><span className="lg:hidden">, </span>{longDate(doc.createdAt)}</p>
            <p className="mt-2 text-dim">{doc.words.toLocaleString("en")} words<br className="max-lg:hidden" /><span className="lg:hidden">, </span>{readingTime(doc.words).toLowerCase()}</p>
            {doc.tags.length > 0 && <p className="mt-2 italic text-dim">{doc.tags.join(", ")}</p>}
            {layout.pageCount > 1 && <p className="mt-5 text-ivory max-lg:hidden" aria-live="off">Sheet {sheet} of {layout.pageCount}</p>}
          </aside>
          <motion.div className="print-root flex flex-col gap-10" initial={movement ? { y: 130, rotate: -1.1, scale: 0.97 } : false} animate={{ y: 0, rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 62, damping: 16, delay: 0.18 }}>
            {Array.from({ length: layout.pageCount }, (_, i) => <Sheet key={`${doc.id}-${i}`} layout={layout} text={trimmed} doc={doc} page={i} style={style} />)}
          </motion.div>
          {blank && <p className="no-print self-start pt-10 text-dim">Nothing typed yet. Go back to the typewriter and the page will be here when you’ve finished.</p>}
        </div>
      </div>

      <AnimatePresence>{panel === "publish" && <PublishPanel key="publish" doc={doc} text={trimmed} />}</AnimatePresence>
    </motion.section>
  );
}
