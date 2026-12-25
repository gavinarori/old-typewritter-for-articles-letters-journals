"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { TypingEngine } from "@/lib/engine/TypingEngine";
import type { Machine } from "@/lib/scene/machine";
import { useDesk } from "@/lib/store";
import { CameraRig } from "./CameraRig";
import { DeskLamp } from "./DeskLamp";
import { DeskObjects } from "./DeskObjects";
import { Lighting } from "./Lighting";
import { Room } from "./Room";
import { Typewriter, type Hands } from "./typewriter/Typewriter";
import { WindowView } from "./WindowView";

/** Watches real frame times and trades resolution for smoothness, once, gently. */
function Pace({ onQuality }: { onQuality: (q: number) => void }) {
  const { setDpr } = useThree();
  const s = useRef({ n: 0, sum: 0, skip: 40, dpr: Math.min(window.devicePixelRatio || 1, 2), floor: 0.75 });
  useFrame((_, dt) => {
    const p = s.current;
    if (p.skip > 0) { p.skip--; return; }
    if (dt > 0.25) return;            // a tab coming back, not a slow frame
    p.n++; p.sum += dt;
    if (p.n < 50) return;
    const ms = (p.sum / p.n) * 1000;
    p.n = p.sum = 0;
    if (ms > 23 && p.dpr > p.floor) {
      p.dpr = Math.max(p.floor, p.dpr * (ms > 40 ? 0.7 : 0.84));
      setDpr(p.dpr);
      p.skip = 20;
      if (p.dpr <= 1) onQuality(0);
    } else if (ms < 23) p.skip = 900;
  });
  return null;
}

/** While a full page covers the desk there is no need to keep painting it. */
function Throttle() {
  const mode = useDesk((s) => s.mode);
  const set = useThree((s) => s.setFrameloop);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (mode === "write" || mode === "threshold") { set("always"); return; }
    const t = setTimeout(() => set("demand"), 2600);
    const slow = setInterval(() => invalidate(), 1000);
    return () => { clearTimeout(t); clearInterval(slow); };
  }, [mode, set, invalidate]);
  return null;
}

export default function SceneCanvas({ machine, engine, hands, onLost, onReady }: { machine: Machine; engine: TypingEngine; hands: Hands; onLost: () => void; onReady: () => void }) {
  const [quality, setQuality] = useState(1);
  const actions = useDesk;
  return (
    <Canvas
      className="!absolute inset-0"
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 2]}
      camera={{ position: [2.6, 16.4, 27], fov: 46, near: 0.5, far: 160 }}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping }}
      onCreated={({ gl, scene }) => {
        scene.background = new THREE.Color("#050504");
        gl.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); onLost(); });
        if (process.env.NODE_ENV !== "production") (window as unknown as Record<string, unknown>).__gl = gl;
        requestAnimationFrame(() => requestAnimationFrame(onReady));
      }}
      aria-hidden
    >
      <CameraRig machine={machine} />
      <Lighting machine={machine} quality={quality} />
      <Room />
      <WindowView onPick={() => actions.getState().setPanel("window")} />
      <DeskLamp onToggle={() => { const s = actions.getState(); s.setLamp({ on: !s.lamp.on }); }} />
      <DeskObjects onLibrary={() => actions.getState().setMode("library")} onRead={() => actions.getState().setMode("read")} />
      <Typewriter machine={machine} engine={engine} hands={hands} />
      <Pace onQuality={setQuality} />
      <Throttle />
    </Canvas>
  );
}
