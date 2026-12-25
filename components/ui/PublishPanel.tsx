"use client";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { copyFormatted, copyPlain, DESTINATIONS, download, fileStem, toHtml, toMarkdown, toPlain, type Destination, type DestinationSpec } from "@/lib/documents/export";
import { EMBEDDED } from "@/lib/assets";
import { displayTitle, type DocMeta } from "@/lib/documents/types";
import { useDesk } from "@/lib/store";

interface Outcome { text: string; url?: string }

/** Everything that takes a page out of the room. The original never changes. */
export function PublishPanel({ doc, text }: { doc: DocMeta; text: string }) {
  const { say, sites, prefs, setPanel } = useDesk();
  const [went, setWent] = useState<Partial<Record<Destination, Outcome>>>({});
  const [canShare, setCanShare] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const blank = !text.trim();
  useEffect(() => { setCanShare(!EMBEDDED && typeof navigator !== "undefined" && !!navigator.share); root.current?.focus({ preventScroll: true }); }, []);

  const plain = toPlain(doc, text);
  const stem = fileStem(doc);

  const copyText = async () => say((await copyPlain(plain)) ? "Copied as plain text" : "This browser wouldn’t allow copying. Download the text instead.");
  const copyRich = async () => {
    const r = await copyFormatted(toHtml(doc, text), plain);
    say(r === "formatted" ? "Copied with formatting" : r === "plain" ? "Copied as plain text; this browser doesn’t copy formatting" : "This browser wouldn’t allow copying. Download the text instead.");
  };
  const share = async () => {
    try { await navigator.share({ title: displayTitle(doc), text: plain }); } catch (e) { if ((e as Error).name !== "AbortError") say("Sharing isn’t available here. Copy the text instead."); }
  };

  const send = async (d: DestinationSpec) => {
    const body = d.format === "markdown" ? toMarkdown(doc, text, { heading: false }) : "";
    const got = d.format === "markdown" ? ((await copyPlain(body)) ? "Markdown" : false) : await copyFormatted(toHtml(doc, text, { heading: false }), text);
    if (!got) { setWent((w) => ({ ...w, [d.id]: { text: "This browser wouldn’t allow copying, so nothing was opened. Download the file and paste from there." } })); return; }
    const url = d.url(d.id === "wordpress" ? sites.wordpress : d.id === "substack" ? sites.substack : undefined);
    const tab = EMBEDDED ? null : window.open(url, "_blank");
    if (tab) tab.opener = null;
    const what = got === "Markdown" ? "Copied as Markdown." : got === "formatted" ? "Copied with formatting." : "Copied as plain text.";
    setWent((w) => ({ ...w, [d.id]: { text: tab ? `${what} ${d.then} It isn’t published until you do that on ${d.name}.` : EMBEDDED ? what : `${what} The new tab was blocked:`, url: tab ? undefined : url } }));
  };

  return (
    <motion.div ref={root} tabIndex={-1} role="dialog" aria-label="Share and publish"
      className="plate scroller no-print absolute right-3 top-[62px] z-30 max-h-[calc(100dvh-84px)] w-[min(400px,calc(100vw-24px))] p-6 !outline-none sm:right-6 max-sm:top-[104px] max-sm:max-h-[calc(100dvh-124px)]"
      initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16, transition: { duration: 0.14 } }} transition={{ type: "spring", stiffness: 380, damping: 32 }}>
      <div className="flex items-start justify-between gap-3">
        <h2>Share and publish</h2>
        <button type="button" className="word -mr-2 -mt-2" onClick={() => setPanel(null)}>Close</button>
      </div>
      {blank ? <p className="mt-2">There’s nothing on the page yet.</p> : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className="quiet-btn" onClick={copyText}>Copy text</button>
            <button type="button" className="quiet-btn" onClick={copyRich}>Copy formatted</button>
            {!EMBEDDED && <>
            <button type="button" className="quiet-btn" onClick={() => { download(`${stem}.txt`, "text/plain", plain); say("Downloaded as .txt"); }}>Download .txt</button>
            <button type="button" className="quiet-btn" onClick={() => { download(`${stem}.md`, "text/markdown", toMarkdown(doc, text)); say("Downloaded as .md"); }}>Download .md</button>
            <button type="button" className="quiet-btn" onClick={() => window.print()}>Print or PDF</button>
            </>}
            {canShare && <button type="button" className="quiet-btn" onClick={share}>Share…</button>}
          </div>
          {EMBEDDED && <p className="mt-3 text-[16px] leading-snug text-dim">Downloading, printing and the share sheet work in the app itself; this hosted preview isn’t allowed to use them.</p>}
          <hr className="my-5" />
          <h3 className="text-[19px]">Publish somewhere</h3>
          <p className="mt-1 text-[16px] leading-snug text-dim">Each button copies the piece in the form that site reads best{EMBEDDED ? ", then gives you a link to its editor" : " and opens its editor in a new tab"}. You paste, look it over, and publish it there.</p>
          <div className="mt-3 flex items-center justify-between gap-3 rounded-[3px] bg-black/25 px-3 py-2">
            <span className="min-w-0 truncate"><span className="text-dim">Title: </span>{displayTitle(doc)}</span>
            <button type="button" className="underline decoration-brass underline-offset-4" onClick={async () => say((await copyPlain(displayTitle(doc))) ? "Title copied" : "This browser wouldn’t allow copying")}>Copy title</button>
          </div>
          <ul className="mt-2 divide-y divide-[rgba(185,178,162,.18)]">
            {DESTINATIONS.map((d) => (
              <li key={d.id} className="py-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span><span className="block leading-tight">{d.name}</span><span className="block text-[15px] leading-tight text-dim">{d.format === "markdown" ? "Markdown" : "Formatted text"}</span></span>
                  <button type="button" className="quiet-btn flex-none" onClick={() => send(d)}>{EMBEDDED ? "Copy for this" : "Copy and open"}</button>
                </div>
                {d.site && (
                  <label className="mt-2 block text-[15px] text-dim">{d.site.label}
                    <input className="field mt-1 !py-1.5 text-ivory" inputMode="url" placeholder={d.site.placeholder} value={d.id === "wordpress" ? sites.wordpress : sites.substack}
                      onChange={(e) => prefs({ sites: { ...sites, [d.id]: e.target.value } })} />
                  </label>
                )}
                {went[d.id] && <p role="status" className="mt-2 text-[16px] leading-snug text-[#f0cb84]">{went[d.id]!.text}{went[d.id]!.url && <> <a className="underline underline-offset-4" href={went[d.id]!.url} target="_blank" rel="noopener noreferrer">Open {d.name}</a></>}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </motion.div>
  );
}
