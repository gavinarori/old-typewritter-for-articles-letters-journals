"use client";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { indexAt } from "@/lib/engine/layout";
import type { TypingEngine } from "@/lib/engine/TypingEngine";
import { typeReady } from "@/lib/paper/ink";
import { LEFT_MARGIN, LINE_HEIGHT, PAGE } from "@/lib/paper/page";
import { PageCanvas, paperStock, type Dirty } from "@/lib/paper/PageCanvas";
import { paperPath } from "@/lib/scene/dims";
import type { Machine } from "@/lib/scene/machine";
import { useDesk } from "@/lib/store";

const PPI = 200;
const ROWS = 120;
const COLS = 6;

/**
 * The sheet in the machine: a strip bent along the platen's path each time it
 * moves, wearing a canvas that is updated one struck character at a time.
 */
export function PaperSheet({ machine, engine, onPlace }: { machine: Machine; engine: TypingEngine; onPlace: (index: number) => void }) {
  const gl = useThree((s) => s.gl);
  const [page, setPage] = useState<PageCanvas | null>(null);
  const group = useRef<THREE.Group>(null!);
  const lastPath = useRef(NaN);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const n = (ROWS + 1) * (COLS + 1);
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const uv = new Float32Array(n * 2);
    const idx: number[] = [];
    for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
      const i = r * (COLS + 1) + c;
      uv[i * 2] = c / COLS;
      uv[i * 2 + 1] = r / ROWS;
      if (r < ROWS && c < COLS) idx.push(i, i + COLS + 1, i + 1, i + 1, i + COLS + 1, i + COLS + 2);
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }, []);

  const { texture, patch, front, back } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(PAGE.width * PPI);
    canvas.height = Math.round(PAGE.height * PPI);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    texture.anisotropy = Math.min(12, gl.capabilities.getMaxAnisotropy());
    const small = document.createElement("canvas");
    small.width = canvas.width;
    small.height = Math.ceil(0.5 * PPI);
    const patch = new THREE.CanvasTexture(small);
    patch.colorSpace = THREE.SRGBColorSpace;
    patch.flipY = false;
    patch.generateMipmaps = false;
    patch.minFilter = THREE.LinearFilter;
    const make = (side: THREE.Side, map: THREE.Texture | null) => {
      const m = new THREE.MeshStandardMaterial({ map, color: map ? "#ffffff" : "#d6c8a6", roughness: 0.94, side, envMapIntensity: 0.55 });
      m.onBeforeCompile = (s) => {
        // sharpen the mip choice: small type matters more than a little shimmer
        s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", `
          #ifdef USE_MAP
            vec4 sampledDiffuseColor = texture2D(map, vMapUv, -0.75);
            diffuseColor *= sampledDiffuseColor;
          #endif`);
      };
      return m;
    };
    return { texture, patch, front: make(THREE.FrontSide, texture), back: make(THREE.BackSide, null) };
  }, [gl]);

  useEffect(() => {
    let live = true;
    void Promise.all([typeReady(), paperStock()]).then(([, stock]) => {
      if (!live) return;
      const p = new PageCanvas(PPI, stock);
      texture.image = p.canvas;
      texture.needsUpdate = true;
      setPage(p);
    });
    return () => { live = false; };
  }, [texture]);

  const draw = () => {
    if (!page) return;
    const d = useDesk.getState();
    const sel: [number, number] | null = engine.hasSelection ? [Math.min(engine.selStart, engine.selEnd), Math.max(engine.selStart, engine.selEnd)] : null;
    const same = machine.sheet === engine.meta.id;
    if (!same) return; // the old sheet is on its way out; leave its type alone
    const r = page.draw(engine.layout, engine.text, engine.meta.title, machine.page, { face: d.typeface, ribbon: engine.meta.ribbon, spacing: engine.spacing }, sel, machine.sheet);
    if (r === "all") texture.needsUpdate = true;
    else if (r) upload(r);
  };

  const upload = (r: Dirty) => {
    const small = patch.image as HTMLCanvasElement;
    if (r.h > small.height) { texture.needsUpdate = true; return; }
    const w = Math.min(r.w, page!.canvas.width - r.x), h = Math.min(r.h, page!.canvas.height - r.y);
    if (w <= 0 || h <= 0) return;
    const g = small.getContext("2d")!;
    g.drawImage(page!.canvas, r.x, r.y, w, h, 0, 0, w, h);
    patch.needsUpdate = true;
    gl.copyTextureToTexture(patch, texture, new THREE.Box2(new THREE.Vector2(0, 0), new THREE.Vector2(w, h)), new THREE.Vector2(r.x, r.y));
  };

  useEffect(() => {
    if (!page) return;
    machine.onPage = draw;
    const off = engine.on((e) => {
      const d = useDesk.getState();
      if (e.type === "erase" && e.char && d.eraserMarks) page.smudge(engine.pos.row, engine.pos.col, e.char);
      if (e.type === "load" || e.type === "relayout") page.clearGhosts();
    });
    const offDesk = useDesk.subscribe((a, b) => { if (a.typeface !== b.typeface) machine.commitAt = machine.clock; });
    machine.commitAt = Math.max(machine.clock, 0.0001);
    return () => { off(); offDesk(); machine.onPage = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const tmp = useMemo(() => [0, 0, 0, 0], []);
  useFrame(() => {
    if (page && machine.commitAt && machine.clock >= machine.commitAt) {
      machine.commitAt = 0;
      machine.settleOn(engine);
      draw();
    }
    const feed = machine.feedOut;
    const uncurl = machine.uncurlOut;
    const key = feed + uncurl * 100;
    group.current.visible = !!page && machine.sheet !== "";
    group.current.position.set(0, machine.liftOut, machine.liftOut * -0.42);
    if (key === lastPath.current) return;
    lastPath.current = key;
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const nor = geometry.attributes.normal as THREE.BufferAttribute;
    for (let r = 0; r <= ROWS; r++) {
      const p = (r / ROWS) * PAGE.height;
      paperPath(feed - p, uncurl, tmp);
      for (let c = 0; c <= COLS; c++) {
        const i = r * (COLS + 1) + c;
        const u = c / COLS - 0.5;
        // the free end bows very slightly across its width
        const bow = Math.max(0, feed - p - 0.8) * 0.02 * (u * u * 4);
        pos.setXYZ(i, u * PAGE.width, tmp[0] + tmp[2] * bow, tmp[1] + tmp[3] * bow);
        nor.setXYZ(i, -u * 0.05, tmp[2], tmp[3]);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  });

  const click = (e: ThreeEvent<PointerEvent>) => {
    if (!e.uv || e.button !== 0) return;
    e.stopPropagation();
    const x = e.uv.x * PAGE.width - LEFT_MARGIN;
    const y = e.uv.y * PAGE.height;
    const row = Math.round((y - PAGE.firstBaseline + 0.07) / LINE_HEIGHT[engine.spacing]);
    onPlace(indexAt(engine.layout, machine.page, Math.max(0, row), Math.round(x / PAGE.pitch)));
  };

  return (
    <group ref={group} visible={false}>
      <mesh geometry={geometry} material={front} castShadow receiveShadow frustumCulled={false} onPointerDown={click}
        onPointerOver={() => (document.body.style.cursor = "text")} onPointerOut={() => (document.body.style.cursor = "")} />
      <mesh geometry={geometry} material={back} receiveShadow frustumCulled={false} />
    </group>
  );
}
