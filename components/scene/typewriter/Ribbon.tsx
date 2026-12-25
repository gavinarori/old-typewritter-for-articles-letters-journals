"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { box, inchUV, lathe, mirrorX, rod, weld } from "@/lib/scene/build";
import { TYPE } from "@/lib/scene/dims";
import type { Machine } from "@/lib/scene/machine";
import { mat } from "@/lib/scene/materials";

const H = 0.44;
const REST = -0.4;
const RISE = 0.44;
// from the left spool, round a post, through the guide, and out the same way
const PATH: [number, number, number][] = [
  [-4.18, 4.38, 0.1], [-3.2, 4.45, -0.06], [-2.43, 4.58, -0.2], [-1.3, 4.72, -0.42], [-0.5, 4.8, TYPE.z + 0.2], [-0.26, 4.8, TYPE.z + 0.17],
  [0.26, 4.8, TYPE.z + 0.17], [0.5, 4.8, TYPE.z + 0.2], [1.3, 4.72, -0.42], [2.43, 4.58, -0.2], [3.2, 4.45, -0.06], [4.18, 4.38, 0.1],
];
const FOLLOW = [0, 0, 0, 0.35, 0.95, 1, 1, 0.95, 0.35, 0, 0, 0];

export function Ribbon({ machine }: { machine: Machine }) {
  const left = useRef<THREE.Group>(null!);
  const right = useRef<THREE.Group>(null!);
  const guide = useRef<THREE.Group>(null!);
  const fork = useRef<THREE.Group>(null!);

  const g = useMemo(() => {
    const flange = new THREE.Shape();
    flange.absarc(0, 0, 1.0, 0, Math.PI * 2, false);
    for (let i = 0; i < 4; i++) {
      const h = new THREE.Path();
      const c = (i * Math.PI) / 2;
      h.absellipse(Math.cos(c) * 0.62, Math.sin(c) * 0.62, 0.19, 0.24, 0, Math.PI * 2, true, c);
      flange.holes.push(h);
    }
    const plate = (y: number) => {
      const e = new THREE.ExtrudeGeometry(flange, { depth: 0.012, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 48 });
      e.rotateX(-Math.PI / 2);
      e.translate(0, y, 0);
      return e;
    };
    const spool = inchUV(weld(plate(0.26), plate(-0.24), rod(0.17, 0.7, "y", [0, 0.05, 0]), lathe([[0, 0.46], [0.12, 0.45], [0.17, 0.4], [0.17, 0.3]], 20, false)), 0.3);
    const wound = rod(0.86, 0.44, "y", [0, 0.01, 0], 48);

    const strip = new THREE.BufferGeometry();
    const n = PATH.length;
    const pos = new Float32Array(n * 3 * 3), col = new Float32Array(n * 3 * 3), idx: number[] = [];
    const black = new THREE.Color("#0b0a0a"), red = new THREE.Color("#5e1712");
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const c = k === 0 ? red : black;
      const j = (i * 3 + k) * 3;
      c.toArray(col, j);
      if (i < n - 1 && k < 2) { const a = i * 3 + k; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
    }
    strip.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    strip.setAttribute("color", new THREE.BufferAttribute(col, 3));
    strip.setIndex(idx);

    const prong = box(0.055, 0.86, 0.05, 0.015, [0.235, -0.12, 0.02]);
    const carrier = inchUV(weld(prong, mirrorX(prong), box(0.52, 0.09, 0.06, 0.02, [0, -0.52, 0.02])), 0.4);
    // the alignment scale: two fingers of thin plate either side of the type point
    const finger = box(1.15, 0.2, 0.03, 0.012, [0.93, 0, 0]);
    const scale = inchUV(weld(finger, mirrorX(finger), box(0.05, 0.5, 0.05, 0.01, [1.42, -0.25, 0.02]), box(0.05, 0.5, 0.05, 0.01, [-1.42, -0.25, 0.02])), 0.4);
    const ticks = weld(...Array.from({ length: 14 }, (_, i) => {
      const x = 0.42 + Math.floor(i / 2) * 0.14;
      return box(0.012, i % 4 < 2 ? 0.12 : 0.08, 0.012, 0.002, [i % 2 ? x : -x, 0.03, 0.017]);
    }));
    return { spool, wound, strip, carrier, scale, ticks };
  }, []);

  const cloth = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide, envMapIntensity: 0.3 }), []);
  const wound = useMemo(() => new THREE.MeshStandardMaterial({ color: "#0d0c0c", roughness: 0.95, envMapIntensity: 0.25 }), []);
  const tickMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#1a1512" }), []);
  const last = useRef(NaN);

  useFrame(() => {
    left.current.rotation.y = -machine.spool;
    right.current.rotation.y = -machine.spool * 1.14;
    const lift = machine.ribbon;
    // with a shortened carriage throw, the type point walks to meet the page
    const x = machine.carriage - machine.columnX(machine.col, 1);
    const key = lift * 7 + x;
    guide.current.position.set(x, TYPE.y + REST + lift * RISE + 0.06, TYPE.z + 0.2);
    fork.current.position.set(x, TYPE.y - 0.235, TYPE.z + 0.075);
    if (key === last.current) return;
    last.current = key;
    const p = g.strip.attributes.position as THREE.BufferAttribute;
    PATH.forEach(([px, py, pz], i) => {
      const f = FOLLOW[i];
      const cy = i > 2 && i < 9 ? THREE.MathUtils.lerp(py, TYPE.y + REST + lift * RISE, f) : py;
      for (let k = 0; k < 3; k++) p.setXYZ(i * 3 + k, px + x * f, cy + (k / 2 - 0.5) * H, pz);
    });
    p.needsUpdate = true;
    g.strip.computeVertexNormals();
  });

  return (
    <group>
      <group ref={left} position={[-4.18, 4.36, 0.95]}>
        <mesh geometry={g.spool} material={mat.nickel()} castShadow receiveShadow />
        <mesh geometry={g.wound} material={wound} castShadow />
      </group>
      <group ref={right} position={[4.18, 4.36, 0.95]}>
        <mesh geometry={g.spool} material={mat.nickel()} castShadow receiveShadow />
        <mesh geometry={g.wound} material={wound} scale={[0.72, 1, 0.72]} castShadow />
      </group>
      <mesh geometry={g.strip} material={cloth} frustumCulled={false} castShadow />
      <group ref={guide}><mesh geometry={g.carrier} material={mat.nickel()} castShadow /></group>
      <group ref={fork}>
        <mesh geometry={g.scale} material={mat.nickel()} castShadow receiveShadow />
        <mesh geometry={g.ticks} material={tickMat} />
      </group>
    </group>
  );
}
