"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { air } from "@/lib/scene/atmosphere";
import { box, inchUV, lathe, mirrorX, rod, weld } from "@/lib/scene/build";
import { LAMP, WINDOW as W } from "@/lib/scene/dims";
import { mat } from "@/lib/scene/materials";
import { tex } from "@/lib/scene/textures";
import { useDesk } from "@/lib/store";
import { glassFragment, glassVertex } from "./glass.glsl";

const width = W.right - W.left;
const height = W.top - W.sill;
const PANE_W = width / 4;
const PANE_H = 7.15;

export function WindowView({ onPick }: { onPick: () => void }) {
  const glass = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: glassVertex, fragmentShader: glassFragment,
    uniforms: {
      tA: { value: tex.townA() }, tB: { value: tex.townB() }, tN: { value: tex.townC() },
      uTime: { value: 0 }, uPane: { value: new THREE.Vector4(W.left, W.sill, PANE_W, PANE_H) },
      uDisc: { value: new THREE.Vector2() }, uLampAt: { value: new THREE.Vector2() }, uLamp: { value: 0 }, uLampColor: { value: new THREE.Color() }, uSway: { value: 1 }, uFlash: { value: 0 },
      ...Object.fromEntries(["Sky", "Cloud", "Fog", "Panes", "Street", "Stars", "Leaves", "Rain", "Snow", "Settled", "Frost", "Wet", "Sun", "Moon"].map((k) => [`u${k}`, { value: 0 }])),
      ...Object.fromEntries(["SkyTop", "SkyLow", "CloudTint", "Far", "Near", "Haze", "Tree"].map((k) => [`u${k}`, { value: new THREE.Color() }])),
    },
  }), []);

  const g = useMemo(() => {
    const z = W.z;
    const parts: THREE.BufferGeometry[] = [
      box(1.3, height + 2, 1.5, 0.12, [W.left - 0.5, W.sill + height / 2, z + 0.35]),
      box(1.3, height + 2, 1.5, 0.12, [W.right + 0.5, W.sill + height / 2, z + 0.35]),
      box(1.5, height + 1, 0.9, 0.14, [0, W.sill + height / 2, z + 0.3]),
      box(width + 2, 1.3, 1.1, 0.12, [0, W.sill + 0.25, z + 0.4]),
    ];
    for (const x of [W.left + PANE_W, W.right - PANE_W]) parts.push(box(0.42, height, 0.55, 0.1, [x, W.sill + height / 2, z + 0.16]));
    for (let y = W.sill + PANE_H; y < W.top; y += PANE_H) parts.push(box(width, 0.42, 0.55, 0.1, [0, y, z + 0.16]));
    const frame = inchUV(weld(...parts), 0.1);
    const sill = inchUV(box(width + 5, 0.55, 3.4, 0.16, [0, W.sill - 0.45, z + 2.1]), 0.1);
    const latch = weld(lathe([[0, 0], [0.32, 0.03], [0.34, 0.1], [0, 0.12]], 24, false, [0.9, 13.3, z + 0.74], [Math.PI / 2, 0, 0]), box(0.16, 1.9, 0.14, 0.05, [0.9, 12.6, z + 0.95]));
    return { frame, sill, latch };
  }, []);

  const paint = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b8ad92", roughness: 0.75, roughnessMap: tex.smudge(), envMapIntensity: 0.4 }), []);

  useFrame(({ camera }) => {
    const u = glass.uniforms, p = air.p;
    const move = useDesk.getState().movement;
    u.uTime.value = move ? air.time : air.time * 0.35;
    u.uSway.value = move ? 1 : 0;
    for (const [k, v] of Object.entries({ uSky: p.sky, uCloud: p.cloud, uFog: p.fog, uPanes: p.panes, uStreet: p.street, uStars: p.stars, uLeaves: p.leaves, uRain: p.rain, uSnow: p.snow, uSettled: p.settled, uFrost: p.frost, uWet: p.wet, uSun: p.sun, uMoon: p.moon, uFlash: air.flash, uLamp: air.lamp })) u[k].value = v;
    for (const [k, v] of Object.entries({ uSkyTop: p.skyTop, uSkyLow: p.skyLow, uCloudTint: p.cloudTint, uFar: p.far, uNear: p.near, uHaze: p.haze, uTree: p.tree })) (u[k].value as THREE.Color).setRGB(v[0], v[1], v[2]);
    (u.uDisc.value as THREE.Vector2).set(p.discX * 17, 4 + p.discY * 15);
    (u.uLampColor.value as THREE.Color).copy(air.lampColor);
    // mirror image of the lamp behind the glass
    const c = camera.position, mz = 2 * W.z - LAMP.head[2];
    const k = (c.z - W.z) / (c.z - mz);
    (u.uLampAt.value as THREE.Vector2).set(c.x + (LAMP.head[0] - c.x) * k, c.y + (LAMP.head[1] - 0.6 - c.y) * k);
  });

  return (
    <group>
      <mesh material={glass} position={[0, W.sill + height / 2, W.z]} onPointerDown={(e) => { e.stopPropagation(); onPick(); }}
        onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        <planeGeometry args={[width, height]} />
      </mesh>
      <mesh geometry={g.frame} material={paint} castShadow receiveShadow />
      <mesh geometry={g.sill} material={paint} castShadow receiveShadow />
      <mesh geometry={g.latch} material={mat.brass()} />
      <Curtain side={-1} /><Curtain side={1} />
      <mesh geometry={useMemo(() => rod(0.28, 40, "x", [0, 32, W.z + 1.8]), [])} material={mat.brass()} />
    </group>
  );
}

function Curtain({ side }: { side: 1 | -1 }) {
  const shader = useRef<{ uniforms: Record<string, { value: number }> } | null>(null);
  const geometry = useMemo(() => {
    const w = 8.4, h = 33, nx = 110, ny = 40;
    const g = new THREE.PlaneGeometry(w, h, nx, ny);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      const gather = 1 - 0.1 * v;
      const f = u * 6.5 * Math.PI * 2;
      const z = Math.sin(f + 0.8 * Math.sin(u * 9 + v * 1.4)) * 0.62 + Math.sin(f * 0.43 + 2 + v) * 0.34;
      p.setXYZ(i, p.getX(i) * gather + Math.cos(f) * 0.1, p.getY(i), z * (0.75 + 0.35 * (1 - v)));
      uv.setXY(i, u * 3.4, v * 7.2);
    }
    g.computeVertexNormals();
    if (side < 0) { const m = mirrorX(g); m.translate(-14.6, 15.4, W.z + 1.7); return m; }
    g.translate(14.6, 15.4, W.z + 1.7);
    return g;
  }, [side]);
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#7d6b4d", map: null, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.35, bumpMap: tex.linen(), bumpScale: 0.5 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = { value: 0 }; s.uniforms.uA = { value: 0 }; s.uniforms.uBack = { value: 0 };
      shader.current = s as unknown as typeof shader.current;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT, uA;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          float hang = 1.0 - clamp((position.y) / 32.0, 0.0, 1.0);
          transformed.z += (sin(uT * 0.55 + position.x * 0.5 + position.y * 0.07) * 0.6 + sin(uT * 0.9 + position.x * 1.1) * 0.22) * hang * hang * uA;
          transformed.x += sin(uT * 0.42 + position.y * 0.09) * 0.5 * hang * hang * uA;`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uBack;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uBack;");
    };
    return m;
  }, []);
  useFrame(() => {
    if (!shader.current) return;
    const u = shader.current.uniforms;
    const d = useDesk.getState();
    u.uT.value = air.time;
    u.uA.value = d.movement ? air.p.curtain : 0;
    // daylight coming through the weave
    u.uBack.value = Math.min(0.3, air.p.glow * 0.045) + air.flash * 0.05;
  });
  return <mesh geometry={geometry} material={material} receiveShadow castShadow />;
}
