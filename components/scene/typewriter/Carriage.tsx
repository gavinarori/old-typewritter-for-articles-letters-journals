"use client";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { TypingEngine } from "@/lib/engine/TypingEngine";
import { LINE_HEIGHT, PAGE } from "@/lib/paper/page";
import { box, canvasTexture, inchUV, lathe, mirrorX, rod, sidePlate, tube, weld } from "@/lib/scene/build";
import { paperPath, PLATEN } from "@/lib/scene/dims";
import type { Machine } from "@/lib/scene/machine";
import { mat } from "@/lib/scene/materials";
import { useDesk } from "@/lib/store";
import { PaperSheet } from "./PaperSheet";

const { y: Y, z: Z, r: R, half: H } = PLATEN;

function sidePlates() {
  const s = new THREE.Shape();
  s.moveTo(-3.1, 4.22);
  s.lineTo(-0.72, 4.22);
  s.bezierCurveTo(-0.45, 4.3, -0.5, 4.75, -0.62, 5.1);
  s.bezierCurveTo(-0.72, 5.75, -1.1, 6.12, -1.7, 6.14);
  s.bezierCurveTo(-2.5, 6.14, -2.9, 5.6, -3.12, 5.0);
  s.closePath();
  const right = sidePlate(s, 0.22, H + 0.13, 0.06);
  return weld(right, mirrorX(right));
}

/** Ridged bakelite, for fingers with ink on them. */
function knob(x: number) {
  const g = new THREE.CylinderGeometry(0.6, 0.6, 0.62, 96, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i));
    if (r < 0.3) continue;
    const y = p.getY(i) / 0.31;
    const f = (1 - 0.045 * Math.max(0, Math.cos(a * 24)) * (Math.abs(y) < 0.8 ? 1 : 0)) * (1 - 0.12 * Math.max(0, Math.abs(y) - 0.7) / 0.3);
    p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f);
  }
  g.computeVertexNormals();
  g.rotateZ(-Math.PI / 2);
  g.translate(x, 0, 0);
  return g;
}

export function Carriage({ machine, engine, onPlace, onReturn }: { machine: Machine; engine: TypingEngine; onPlace: (i: number) => void; onReturn: () => void }) {
  const root = useRef<THREE.Group>(null!);
  const platen = useRef<THREE.Group>(null!);
  const lever = useRef<THREE.Group>(null!);
  const drag = useRef<number | null>(null);
  const spacing = useDesk((s) => s.spacing);
  // the bail sits in the white between two typed lines, whatever the spacing
  const bailShift = useMemo(() => {
    const lh = LINE_HEIGHT[spacing];
    const s = lh * (Math.round(1.0 / lh) + 0.5) + 0.006;
    const a = [0, 0, 0, 0], b = [0, 0, 0, 0];
    paperPath(s, 0, a); paperPath(1.03, 0, b);
    return [0, a[0] - b[0], a[1] - b[1]] as [number, number, number];
  }, [spacing]);

  const g = useMemo(() => {
    const bailAt = [0, 0, 0, 0];
    paperPath(1.03, 0, bailAt);
    const by = bailAt[0] + bailAt[2] * 0.055, bz = bailAt[1] + bailAt[3] * 0.055;

    const roller = rod(R, H * 2, "x", [0, 0, 0], 64);
    const knobs = weld(knob(H + 0.86), knob(-H - 0.86));
    const caps = weld(rod(R * 0.96, 0.08, "x", [H + 0.02, 0, 0], 48), rod(R * 0.96, 0.08, "x", [-H - 0.02, 0, 0], 48), rod(0.24, 0.4, "x", [H + 0.4, 0, 0], 24), rod(0.24, 0.4, "x", [-H - 0.4, 0, 0], 24),
      rod(0.36, 0.04, "x", [H + 1.18, 0, 0], 32), rod(0.36, 0.04, "x", [-H - 1.18, 0, 0], 32));

    const frame = inchUV(weld(sidePlates(), box(H * 2 + 0.3, 0.26, 0.34, 0.06, [0, 4.3, -1.35]), box(H * 2 + 0.3, 0.3, 0.4, 0.06, [0, 4.3, -2.95]), box(H * 2, 0.08, 1.9, 0.03, [0, 4.38, -3.3], [0.16, 0, 0])));

    const arm = tube([[H - 0.02, 5.4, -1.6], [H - 0.02, 6.05, -1.25], [H - 0.04, by + 0.12, bz - 0.05], [H - 0.1, by, bz]], 0.05, 20, 8);
    const bail = inchUV(weld(rod(0.032, H * 2 - 0.14, "x", [0, by, bz], 14), arm, mirrorX(arm)), 0.3);
    const fittings = inchUV(weld(
      // margin rail and its stops, behind
      rod(0.05, H * 2, "x", [0, 5.72, -3.02], 12), box(0.24, 0.3, 0.22, 0.04, [-3.7, 5.76, -3.02]), box(0.24, 0.3, 0.22, 0.04, [3.7, 5.76, -3.02]),
      // paper release, right shoulder
      tube([[H + 0.16, 5.9, -2.3], [H + 0.32, 6.3, -2.1], [H + 0.42, 6.55, -1.6]], 0.055, 16, 8), lathe([[0, 0.16], [0.12, 0.12], [0.15, 0], [0.12, -0.12], [0, -0.16]], 16, true, [H + 0.43, 6.58, -1.52])), 0.3);
    const grips = weld(rod(0.13, 0.36, "x", [4.02, by, bz], 20), rod(0.13, 0.36, "x", [-4.02, by, bz], 20));

    // the return lever: a long flattened spoon
    const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [-0.42, 0.14, 0.5], [-0.86, 0.17, 1.25], [-1.35, 0.06, 2.05], [-1.72, -0.04, 2.6]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
    const spoon = new THREE.TubeGeometry(curve, 48, 0.1, 14, false);
    const sp = spoon.attributes.position;
    const uv = spoon.attributes.uv;
    const c = new THREE.Vector3();
    for (let i = 0; i < sp.count; i++) {
      const u = uv.getX(i);
      curve.getPointAt(Math.min(1, u), c);
      const wide = (0.75 + 2.0 * THREE.MathUtils.smoothstep(u, 0.35, 0.86)) * Math.sqrt(Math.max(0.0, 1 - Math.max(0, (u - 0.93) / 0.07) ** 2));
      sp.setXYZ(i, c.x + (sp.getX(i) - c.x) * wide, c.y + (sp.getY(i) - c.y) * (0.75 - 0.32 * u), c.z + (sp.getZ(i) - c.z) * wide);
    }
    spoon.computeVertexNormals();
    const hub = lathe([[0, 0.2], [0.17, 0.19], [0.22, 0.12], [0.22, -0.3]], 28, false);
    const leverG = inchUV(weld(spoon, hub), 0.4);

    const rule = box(8.9, 0.2, 0.03, 0.01, [0, 0, 0]);
    return { roller, knobs, caps, frame, bail, fittings, grips, leverG, rule };
  }, []);

  // margin scale, engraved in typed columns
  const scale = useMemo(() => new THREE.MeshStandardMaterial({
    metalness: 0.75, roughness: 0.42, envMapIntensity: 1,
    map: canvasTexture(2048, 48, (c, w, h) => {
      c.fillStyle = "#b9b09c"; c.fillRect(0, 0, w, h);
      c.fillStyle = "#1b1714"; c.font = '22px "Nightjar Pica", monospace'; c.textAlign = "center"; c.textBaseline = "alphabetic";
      const px = w / 8.9;
      for (let i = 0; i <= PAGE.cols; i++) {
        const x = w / 2 + (i - PAGE.cols / 2) * PAGE.pitch * px;
        c.fillRect(x - 1, h - (i % 10 === 0 ? 20 : i % 5 === 0 ? 14 : 9), 2, 20);
        if (i % 10 === 0) c.fillText(String(i), x, 22);
      }
    }),
  }), []);

  useFrame(() => {
    root.current.position.x = machine.carriage;
    platen.current.rotation.x = machine.roll;
    lever.current.rotation.y = machine.lever * 0.62;
  });

  const grab = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    drag.current = e.clientY;
    const move = (ev: PointerEvent) => {
      if (drag.current === null) return;
      machine.turn((drag.current - ev.clientY) * -0.022);
      drag.current = ev.clientY;
    };
    const up = () => { drag.current = null; window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); document.body.style.cursor = ""; };
    document.body.style.cursor = "ns-resize";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const point = (c: string) => ({ onPointerOver: () => (document.body.style.cursor = c), onPointerOut: () => { if (drag.current === null) document.body.style.cursor = ""; } });

  return (
    <group ref={root}>
      <mesh geometry={g.frame} material={mat.enamel()} castShadow receiveShadow />
      <mesh geometry={g.fittings} material={mat.nickel()} castShadow receiveShadow />
      <group position={bailShift}>
        <mesh geometry={g.bail} material={mat.nickel()} castShadow receiveShadow />
        <mesh geometry={g.grips} material={mat.rubber()} castShadow />
      </group>
      <group ref={platen} position={[0, Y, Z]}>
        <mesh geometry={g.roller} material={mat.rubber()} castShadow receiveShadow />
        <mesh geometry={g.caps} material={mat.nickel()} castShadow />
        <mesh geometry={g.knobs} material={mat.bakelite()} castShadow receiveShadow onPointerDown={grab} {...point("ns-resize")} />
      </group>
      <group ref={lever} position={[-H - 0.16, 6.1, -1.5]}>
        <mesh geometry={g.leverG} material={mat.nickel()} castShadow onPointerDown={(e) => { e.stopPropagation(); onReturn(); }} {...point("pointer")} />
      </group>
      <mesh geometry={g.rule} material={scale} position={[0, Y - 0.52, Z + R + 0.05]} receiveShadow />
      <PaperSheet machine={machine} engine={engine} onPlace={onPlace} />
    </group>
  );
}
