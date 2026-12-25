"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { air } from "@/lib/scene/atmosphere";
import type { Machine } from "@/lib/scene/machine";
import { useDesk } from "@/lib/store";

type V = [number, number, number];
interface Shot { eye: V; look: V; fov: number }

// Sat back, sat to write, and nose to the page.
const BACK: Shot = { eye: [0.5, 15.6, 23.5], look: [0.2, 7.2, -5], fov: 46 };
const WRITE: Shot = { eye: [0, 11.6, 12.6], look: [0, 5.75, -1.2], fov: 48 };
const CLOSE: Shot = { eye: [0, 9.7, 8.4], look: [0, 6.0, -1.1], fov: 46 };
const DOOR: Shot = { eye: [2.6, 16.4, 27], look: [0.6, 7.8, -6], fov: 46 };
const READ: Shot = { eye: [0, 13.4, 14.5], look: [0, 8.6, -5], fov: 44 };
const BOOK: Shot = { eye: [6.2, 14.2, 17.5], look: [9.6, 1.2, 1.8], fov: 44 };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function between(a: Shot, b: Shot, t: number, out: Shot) {
  for (let i = 0; i < 3; i++) { out.eye[i] = mix(a.eye[i], b.eye[i], t); out.look[i] = mix(a.look[i], b.look[i], t); }
  out.fov = mix(a.fov, b.fov, t);
}

export function CameraRig({ machine }: { machine: Machine }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const eye = useRef(new THREE.Vector3(...DOOR.eye));
  const look = useRef(new THREE.Vector3(...DOOR.look));
  const fov = useRef(DOOR.fov);
  const mouse = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const shot = useRef<Shot>({ eye: [0, 0, 0], look: [0, 0, 0], fov: 46 });

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const d = useDesk.getState();
    const s = shot.current;
    if (d.mode === "threshold") between(DOOR, DOOR, 0, s);
    else if (d.mode === "read") between(READ, READ, 0, s);
    else if (d.mode === "library") between(BOOK, BOOK, 0, s);
    else if (d.lean < 0.5) between(BACK, WRITE, d.lean * 2, s);
    else between(WRITE, CLOSE, d.lean * 2 - 1, s);

    // follow the line a little, so the page never slides out of reach
    const narrow = THREE.MathUtils.clamp((1.35 - size.width / size.height) / 0.7, 0, 1);
    if (d.mode === "write") {
      const f = machine.carriage * mix(0.24, 0.1, narrow) * Math.min(1, d.lean * 2);
      s.eye[0] += f; s.look[0] += f;
    }

    const rate = d.mode === "write" ? 1.9 : 1.5;
    const k = d.movement ? 1 - Math.exp(-dt * rate) : 1 - Math.exp(-dt * 12);
    eye.current.x += (s.eye[0] - eye.current.x) * k; eye.current.y += (s.eye[1] - eye.current.y) * k; eye.current.z += (s.eye[2] - eye.current.z) * k;
    look.current.x += (s.look[0] - look.current.x) * k; look.current.y += (s.look[1] - look.current.y) * k; look.current.z += (s.look[2] - look.current.z) * k;
    fov.current += (s.fov - fov.current) * k;

    const m = mouse.current;
    const calm = d.movement ? 1 : 0;
    m.sx += (m.x * calm - m.sx) * (1 - Math.exp(-dt * 2.2));
    m.sy += (m.y * calm - m.sy) * (1 - Math.exp(-dt * 2.2));
    const depth = eye.current.z / 24;
    const t = air.time;
    camera.position.set(
      eye.current.x + (m.sx * 0.95 + Math.sin(t * 0.31) * 0.07 * calm) * depth,
      eye.current.y + (-m.sy * 0.4 + Math.sin(t * 0.47 + 1) * 0.06 * calm) * depth,
      eye.current.z,
    );
    camera.lookAt(look.current);
    // on tall screens hold the width of the writing, not the height of the room
    const want = Math.tan((mix(20, 15.5, Math.min(1, d.lean)) * Math.PI) / 180);
    const v = Math.max(Math.tan((fov.current * Math.PI) / 360), want / (size.width / size.height));
    const deg = Math.min(78, (Math.atan(v) * 360) / Math.PI);
    if (Math.abs(camera.fov - deg) > 0.001) { camera.fov = deg; camera.updateProjectionMatrix(); }
  }, -1);
  return null;
}
