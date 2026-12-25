"use client";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { loadText } from "@/lib/documents/storage";
import { shortDate } from "@/lib/documents/stats";
import { DOC_TYPES, displayTitle, TYPE_LABEL, type DocMeta, type DocType } from "@/lib/documents/types";
import { useDesk } from "@/lib/store";
import { DocFacts, DocFields } from "./panels";

type Filter = "all" | DocType;

/** The oxblood notebook, opened: a table of contents on the left, one entry on the right. */
export function Library() {
  const { docs, currentId, setMode, openDoc, duplicateDoc, deleteDoc, setPanel, movement } = useDesk();
  const [filter, setFilter] = useState<Filter>("all");
  const [find, setFind] = useState("");
  const [picked, setPicked] = useState<string | null>(currentId);
  const [asking, setAsking] = useState(false);
  const [narrowOpen, setNarrowOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target instanceof HTMLInputElement && e.target.value && e.target.type === "search")) setMode("write"); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [setMode]);
  useEffect(() => setAsking(false), [picked]);

  const groups = useMemo(() => {
    const q = find.trim().toLowerCase();
    const hit = (d: DocMeta) => !q || displayTitle(d).toLowerCase().includes(q) || d.tags.some((t) => t.toLowerCase().includes(q)) || loadText(d.id).toLowerCase().includes(q);
    return DOC_TYPES.filter((t) => filter === "all" || filter === t)
      .map((t) => ({ type: t, list: docs.filter((d) => d.type === t && hit(d)).sort((a, b) => b.updatedAt - a.updatedAt) }))
      .filter((g) => g.list.length);
  }, [docs, filter, find]);

  const doc = docs.find((d) => d.id === picked) ?? null;
  const opening = useMemo(() => (doc ? loadText(doc.id).trim().slice(0, 420) : ""), [doc]);

  const select = (id: string) => { setPicked(id); setNarrowOpen(true); };

  return (
    <motion.section aria-label="Library" className="no-print absolute inset-0 z-30 grid grid-cols-[minmax(0,1fr)] place-items-center bg-black/45 p-3 sm:p-8"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.25 } }} transition={{ duration: 0.4, delay: 0.12 }}
      onPointerDown={(e) => e.target === e.currentTarget && setMode("write")}>
      <motion.div className="on-paper relative flex max-h-full w-full min-w-0 max-w-[1080px]"
        initial={movement ? { y: 60, rotate: 1.6, scale: 0.94 } : false} animate={{ y: 0, rotate: 0, scale: 1 }} exit={movement ? { y: 50, rotate: 1, opacity: 0 } : undefined} transition={{ type: "spring", stiffness: 120, damping: 19, delay: 0.1 }}>
        <div className="notebook flex h-[min(760px,calc(100dvh-40px))] w-full min-w-0">
          {/* contents */}
          <div className={`leaf leaf-l scroller relative min-w-0 flex-[1.15] px-6 pb-10 pt-[14px] sm:px-9 ${narrowOpen ? "max-md:hidden" : ""}`}>
            <div className="flex h-[68px] items-end justify-between gap-4">
              <h2 className="text-[34px] italic leading-[34px]">Writings</h2>
              <button ref={closeRef} type="button" className="ink-btn -translate-y-1 whitespace-nowrap" onClick={() => setMode("write")}>Back<span className="max-sm:sr-only"> to the typewriter</span></button>
            </div>
            <div className="flex h-[68px] items-end gap-3 pb-[6px]">
              <label htmlFor="find">Find</label>
              <input id="find" type="search" className="paper-field" value={find} placeholder="a title, a tag, or any words inside" onChange={(e) => setFind(e.target.value)} />
            </div>
            <div className="flex gap-3 overflow-x-auto md:hidden">
              {(["all", ...DOC_TYPES] as Filter[]).map((f) => <button key={f} type="button" aria-pressed={filter === f} className={`h-[34px] whitespace-nowrap ${filter === f ? "text-oxblood underline underline-offset-4" : ""}`} onClick={() => setFilter(f)}>{f === "all" ? "All" : TYPE_LABEL[f].many}</button>)}
            </div>
            {groups.length === 0 && (
              <p className="max-w-[34ch] pt-[34px] leading-[34px]">
                {find ? <>Nothing here contains “{find}”.</> : <>No {filter === "all" ? "writing" : TYPE_LABEL[filter].many.toLowerCase()} yet. <button type="button" className="text-oxblood underline underline-offset-4" onClick={() => { setMode("write"); setPanel("new"); }}>Put in a fresh sheet</button>.</>}
              </p>
            )}
            {groups.map((g) => (
              <section key={g.type} aria-label={TYPE_LABEL[g.type].many}>
                <h3 className="h-[68px] pt-[34px] text-[22px] italic leading-[34px] text-oxblood">{TYPE_LABEL[g.type].many}</h3>
                <ul>
                  {g.list.map((d) => (
                    <li key={d.id}>
                      <button type="button" className="entry" aria-current={d.id === picked} onClick={() => select(d.id)} onDoubleClick={() => openDoc(d.id)}>
                        <span className="truncate text-[19px]">{displayTitle(d)}</span>
                        <span className="leaders" />
                        <span className="whitespace-nowrap text-[16px] text-ink-soft">{shortDate(d.updatedAt)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          {/* one entry */}
          <div className={`leaf leaf-r scroller min-w-0 flex-1 px-6 pb-8 pt-7 sm:px-9 ${narrowOpen ? "" : "max-md:hidden"}`} style={{ backgroundImage: "none", background: "var(--stock) 0 0 / 520px, var(--paper)" }}>
            <button type="button" className="ink-btn mb-4 md:hidden" onClick={() => setNarrowOpen(false)}>All writings</button>
            {doc ? (
              <div className="flex min-h-full flex-col gap-4">
                <DocFields doc={doc} tone="paper" />
                <DocFacts doc={doc} />
                <p className="line-clamp-6 whitespace-pre-line border-l-2 border-oxblood/50 pl-4 font-type text-[14.5px] leading-[1.6]">{opening || "This sheet is still blank."}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-3">
                  <button type="button" className="ink-btn primary" onClick={() => openDoc(doc.id)}>Open at the typewriter</button>
                  <button type="button" className="ink-btn" onClick={() => openDoc(doc.id, "read")}>Read</button>
                  <button type="button" className="ink-btn" onClick={() => setPicked(duplicateDoc(doc.id))}>Duplicate</button>
                  <button type="button" className="ink-btn" aria-expanded={asking} onClick={() => setAsking(!asking)}>Delete</button>
                </div>
                {asking && (
                  <div role="alertdialog" aria-label="Confirm delete" className="flex flex-wrap items-center gap-2 border-t border-ink-soft/40 pt-3">
                    <span className="mr-auto basis-full">Delete “{displayTitle(doc)}”? This can’t be undone.</span>
                    <button type="button" className="ink-btn primary" onClick={() => { deleteDoc(doc.id); setPicked(useDesk.getState().currentId); setNarrowOpen(false); }}>Delete it</button>
                    <button type="button" autoFocus className="ink-btn" onClick={() => setAsking(false)}>Keep it</button>
                  </div>
                )}
              </div>
            ) : <p className="pt-10">Choose something from the contents.</p>}
          </div>
        </div>
        <div className="flex flex-none flex-col gap-1 self-start pt-14 max-md:hidden" role="group" aria-label="Show">
          {(["all", ...DOC_TYPES] as Filter[]).map((f) => (
            <button key={f} type="button" className="tab" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === "all" ? "All" : TYPE_LABEL[f].many}</button>
          ))}
        </div>
      </motion.div>
    </motion.section>
  );
}
