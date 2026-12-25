"use client";
import { motion } from "motion/react";
import { displayTitle } from "@/lib/documents/types";
import { currentDoc, useDesk } from "@/lib/store";

/** The doorway. One gesture lights the lamp and lets the sound in. */
export function Threshold({ onEnter, returning, lit }: { onEnter: () => void; returning: boolean; lit: boolean }) {
  const doc = useDesk(currentDoc);
  const words = doc?.words ?? 0;
  return (
    <motion.section className="no-print absolute inset-0 z-40 flex flex-col justify-end bg-gradient-to-t from-black/75 via-black/15 to-black/25 p-6 pb-[max(7vh,28px)] sm:p-[6vw] sm:pb-[8vh]"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
      <h1 className="text-[clamp(64px,11vw,168px)] italic leading-[0.86] tracking-[-0.02em] text-ivory [text-shadow:0_2px_40px_rgba(0,0,0,.6)]">Nightjar</h1>
      <p className="mt-4 max-w-[36ch] text-[clamp(19px,1.7vw,25px)] leading-snug text-ivory">
        {returning && words > 0
          ? <>“{doc ? displayTitle(doc) : ""}” is still in the machine, {words.toLocaleString("en")} words in.</>
          : <>A writing room with a typewriter in it. It is late, and there is weather.</>}
      </p>
      <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="button" className="key-btn text-[19px]" onClick={onEnter}>{lit ? "Turn on the lamp" : "Sit down"}</button>
        <span className="text-[17px] text-dim">or just start typing. There is sound.</span>
      </div>
    </motion.section>
  );
}
