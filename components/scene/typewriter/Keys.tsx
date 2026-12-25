"use client";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { KEYS } from "@/lib/engine/keyboard";
import { box, canvasTexture, lathe, rod, weld } from "@/lib/scene/build";
import { KEY, ROW_POS } from "@/lib/scene/dims";
import type { Machine } from "@/lib/scene/machine";
import { mat } from "@/lib/scene/materials";

const COLS = 8;
const ROWS = Math.ceil(KEYS.length / COLS);
const CELL = 160;
const FACE = { plain: "#12100e", dark: "#12100e", red: "#5c1712", green: "#173527" } as const;
const BAR = KEYS.findIndex((k) => k.code === "Space");
const ROUND = KEYS.map((_, i) => i).filter((i) => i !== BAR);

/** All key faces in one atlas: ivory legends printed on card, under glass. */
function legends() {
  return canvasTexture(COLS * CELL, ROWS * CELL, (g) => {
    KEYS.forEach((k, i) => {
      const x = (i % COLS) * CELL, y = Math.floor(i / COLS) * CELL, c = CELL / 2;
      g.save();
      g.translate(x, y);
      g.fillStyle = FACE[k.tone ?? "plain"];
      g.fillRect(0, 0, CELL, CELL);
      const v = g.createRadialGradient(c, c * 0.8, 6, c, c, c);
      v.addColorStop(0, "rgba(255,240,210,0.07)");
      v.addColorStop(1, "rgba(0,0,0,0.28)");
      g.fillStyle = v;
      g.fillRect(0, 0, CELL, CELL);
      g.fillStyle = "#e6d9b8";
      g.textAlign = "center";
      g.textBaseline = "middle";
      const F = '"Nightjar Goudy", Georgia, serif';
      if (k.tone) {
        const words = k.legend;
        g.font = `italic ${words.length > 1 ? 40 : 46}px ${F}`;
        words.forEach((w, n) => g.fillText(w, c, c + (n - (words.length - 1) / 2) * 38 + 2));
      } else if (k.legend.length === 1) {
        g.font = `98px ${F}`;
        g.fillText(k.legend[0], c, c + 4);
      } else {
        g.font = '700 62px "Nightjar Elite", "Courier New", monospace';
        g.fillText(k.legend[1], c, c - 32);
        g.fillText(k.legend[0], c, c + 38);
      }
      g.restore();
    });
  });
}

const home = KEYS.map((k) => {
  const [y, z] = ROW_POS[k.row];
  return new THREE.Vector3(k.x * KEY.pitch, y, z);
});

export function Keys({ machine, onTap }: { machine: Machine; onTap: (index: number) => void }) {
  const rings = useRef<THREE.InstancedMesh>(null!);
  const faces = useRef<THREE.InstancedMesh>(null!);
  const stems = useRef<THREE.InstancedMesh>(null!);
  const bar = useRef<THREE.Group>(null!);
  const drawn = useRef(new Float32Array(KEYS.length).fill(-1));

  const g = useMemo(() => {
    const r = KEY.radius;
    const ring = lathe([[r * 0.55, -0.15], [r * 0.95, -0.09], [r + 0.03, -0.02], [r + 0.038, 0.02], [r + 0.02, 0.055], [r - 0.012, 0.06], [r - 0.025, 0.035]], 30, false);
    const face = new THREE.CircleGeometry(r - 0.01, 28);
    face.rotateX(-Math.PI / 2);
    face.translate(0, 0.036, 0);
    const cells = new Float32Array(ROUND.length * 2);
    ROUND.forEach((k, i) => { cells[i * 2] = (k % COLS) / COLS; cells[i * 2 + 1] = 1 - (Math.floor(k / COLS) + 1) / ROWS; });
    face.setAttribute("cell", new THREE.InstancedBufferAttribute(cells, 2));
    // stem, and the lever running back under the cover
    const stem = weld(rod(0.05, 0.62, "y", [0, -0.42, 0], 10), box(0.055, 0.17, 0.95, 0.015, [0, -0.72, -0.42], [0.1, 0, 0]));
    const spaceBar = box(KEYS[BAR].w! * KEY.pitch, 0.3, 0.52, 0.13, [0, 0, 0], [KEY.tilt * 0.6, 0, 0]);
    const arms = weld(box(0.07, 0.6, 0.12, 0.02, [-2.2, -0.35, -0.05]), box(0.07, 0.6, 0.12, 0.02, [2.2, -0.35, -0.05]));
    return { ring, face, stem, spaceBar, arms };
  }, []);

  const faceMat = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({ map: legends(), roughness: 0.55, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.9 });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec2 cell;")
        .replace("#include <uv_vertex>", `#include <uv_vertex>\nvMapUv = cell + uv * vec2(${(1 / COLS).toFixed(6)}, ${(1 / ROWS).toFixed(6)});`);
    };
    return m;
  }, []);

  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(KEY.tilt, 0, 0)), []);
  const up = useMemo(() => new THREE.Quaternion(), []);
  const one = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const p = useMemo(() => new THREE.Vector3(), []);

  const update = (force: boolean) => {
    let dirty = false;
    ROUND.forEach((k, i) => {
      const v = machine.keys[k];
      if (!force && v === drawn.current[k]) return;
      drawn.current[k] = v;
      dirty = true;
      p.copy(home[k]);
      p.y -= v * KEY.travel;
      p.z += v * 0.035;
      m.compose(p, q, one);
      rings.current.setMatrixAt(i, m);
      faces.current.setMatrixAt(i, m);
      m.compose(p, up, one);
      stems.current.setMatrixAt(i, m);
    });
    if (dirty) for (const r of [rings, faces, stems]) r.current.instanceMatrix.needsUpdate = true;
    bar.current.position.set(0, home[BAR].y - machine.keys[BAR] * KEY.travel, home[BAR].z);
  };

  useLayoutEffect(() => {
    update(true);
    for (const r of [rings, faces, stems]) r.current.computeBoundingSphere();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useFrame(() => update(false));

  const down = (e: ThreeEvent<PointerEvent>) => {
    if (e.instanceId === undefined) return;
    e.stopPropagation();
    onTap(ROUND[e.instanceId]);
  };

  return (
    <group>
      <instancedMesh ref={stems} args={[g.stem, mat.darkSteel(), ROUND.length]} receiveShadow />
      <instancedMesh ref={rings} args={[g.ring, mat.nickel(), ROUND.length]} castShadow receiveShadow />
      <instancedMesh
        ref={faces} args={[g.face, faceMat, ROUND.length]} receiveShadow onPointerDown={down}
        onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}
      />
      <group ref={bar}>
        <mesh geometry={g.spaceBar} material={mat.bakelite()} castShadow receiveShadow onPointerDown={(e) => { e.stopPropagation(); onTap(BAR); }} />
        <mesh geometry={g.arms} material={mat.darkSteel()} />
      </group>
    </group>
  );
}
