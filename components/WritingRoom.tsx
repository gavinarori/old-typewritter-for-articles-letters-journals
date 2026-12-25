"use client";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { asset, EMBEDDED } from "@/lib/assets";
import { audio } from "@/lib/audio/AudioDesk";
import { air } from "@/lib/scene/atmosphere";
import { getMachine } from "@/lib/scene/machine";
import { engine, saveNow, useDesk } from "@/lib/store";
import { PageInput, type PageInputHandle } from "./PageInput";
import { DeskRail } from "./ui/DeskRail";
import { Library } from "./ui/Library";
import { Reader } from "./ui/Reader";
import { Threshold } from "./ui/Threshold";

const SceneCanvas = dynamic(() => import("./scene/SceneCanvas"), { ssr: false });
const FlatDesk = dynamic(() => import("./FlatDesk"), { ssr: false });

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch { return false; }
}

export function WritingRoom() {
  const machine = useMemo(() => getMachine(engine), []);
  const input = useRef<PageInputHandle>(null);
  const [scene, setScene] = useState<"wait" | "room" | "flat">("wait");
  const [shown, setShown] = useState(false);
  const [first, setFirst] = useState({ returning: false, lit: true });
  const { ready, mode, panel, toast, movement } = useDesk();

  useEffect(() => {
    const s = useDesk.getState();
    s.boot();
    const now = useDesk.getState();
    const returning = now.docs.length > 1 || engine.text.trim().length > 0;
    if (!returning) now.setLamp({ on: true });
    setFirst({ returning, lit: useDesk.getState().lamp.on });
    setScene(hasWebGL() ? "room" : "flat");
    audio.prepare();
    audio.apply(now.sound);
    audio.setEnvironment(now.env);
    const off = useDesk.subscribe((a, b) => {
      if (a.sound !== b.sound) audio.apply(a.sound);
      if (a.env !== b.env) audio.setEnvironment(a.env);
    });
    if (process.env.NODE_ENV !== "production") (window as unknown as Record<string, unknown>).__n = { desk: useDesk, engine, machine, air, audio };
    return off;
  }, [machine]);

  const enter = useCallback(() => {
    if (useDesk.getState().mode !== "threshold") return;
    audio.wake();
    useDesk.getState().setMode("write");
  }, []);
  const toPage = useCallback(() => input.current?.focus(), []);
  const toControls = useCallback(() => {
    useDesk.getState().setControlsHidden(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>("nav .word")?.focus());
  }, []);

  // back to the keys whenever the desk is clear
  useEffect(() => { if (mode === "write" && panel === null) toPage(); }, [mode, panel, toPage]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const s = useDesk.getState();
      if (s.mode === "threshold" && !(e.metaKey || e.ctrlKey || e.altKey) && !(e.target instanceof HTMLButtonElement)) {
        // let the very first letter reach the paper; Enter and Space only open the door
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); enter(); }
        else if (e.key.length === 1) { toPage(); enter(); }
        return;
      }
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      const run: Record<string, () => void> = {
        s: () => { saveNow(); s.say("Saved"); },
        o: () => s.setMode(s.mode === "library" ? "write" : "library"),
        enter: () => s.setMode(s.mode === "read" ? "write" : "read"),
        p: () => { if (s.mode === "read") window.print(); else { s.setMode("read"); setTimeout(() => window.print(), 900); } },
        ".": () => s.setControlsHidden(!s.controlsHidden),
      };
      if (run[k] && !(EMBEDDED && k === "p") && !e.shiftKey && s.mode !== "threshold") { e.preventDefault(); run[k](); }
    };
    const touch = () => audio.wake();
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", touch, { passive: true });
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("pointerdown", touch); };
  }, [enter, toPage]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => useDesk.setState({ toast: null }), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const hands = useMemo(() => ({
    tap: (i: number) => { enter(); input.current?.tap(i); },
    place: (i: number) => { enter(); input.current?.place(i); },
    lineReturn: () => { enter(); input.current?.lineReturn(); },
  }), [enter]);

  const vars = { "--grain": `url(${asset("textures/grain.webp")})`, "--stock": `url(${asset("textures/paper.webp")})`, "--linen": `url(${asset("textures/linen.webp")})` } as React.CSSProperties;

  return (
    <main className={`fixed inset-0 overflow-hidden ${movement ? "" : "still"}`} style={vars}>
      <div className="no-print absolute inset-0"
        onPointerUp={() => { const s = useDesk.getState(); if (s.mode === "write" && !s.panel) toPage(); }}
        onWheel={(e) => { if (mode !== "write") return; if (e.ctrlKey) useDesk.getState().prefs({ lean: Math.min(1, Math.max(0, useDesk.getState().lean - e.deltaY * 0.004)) }); else machine.turn(Math.max(-0.5, Math.min(0.5, e.deltaY * 0.004))); }}>
        <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: shown || scene === "flat" ? 1 : 0 }} transition={{ duration: 1.6, ease: "easeOut" }}>
          {scene === "room" && <SceneCanvas machine={machine} engine={engine} hands={hands} onLost={() => setScene("flat")} onReady={() => { setShown(true); if (process.env.NODE_ENV !== "production") (window as unknown as Record<string, unknown>).__ready = true; }} />}
          {scene === "flat" && <FlatDesk machine={machine} onPlace={hands.place} />}
        </motion.div>
        <div className="optics" />
      </div>

      {ready && <div inert={mode === "read" || mode === "library"}><PageInput ref={input} machine={machine} onFirstKey={enter} onLeave={toControls} /></div>}
      <p id="page-help" className="sr-only">Type to write. Tab indents. Press Escape to reach the controls. Up and down arrows move by typed line.</p>

      {mode === "write" && <DeskRail backToPage={toPage} />}
      <AnimatePresence>
        {ready && mode === "threshold" && <Threshold key="threshold" onEnter={enter} returning={first.returning} lit={first.lit} />}
        {mode === "library" && <Library key="library" />}
        {mode === "read" && <Reader key="read" />}
      </AnimatePresence>

      <div role="status" className="no-print pointer-events-none absolute inset-x-0 bottom-8 z-50 grid place-items-center">
        <AnimatePresence>
          {toast && (
            <motion.span key={toast.id} className="rounded-[2px] bg-paper px-4 py-2 font-type text-[15px] text-ink shadow-[0_8px_24px_rgba(0,0,0,.55)]"
              initial={{ opacity: 0, y: 14, rotate: -1.2 }} animate={{ opacity: 1, y: 0, rotate: -0.6 }} exit={{ opacity: 0, y: 6 }}>{toast.text}</motion.span>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
