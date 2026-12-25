"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { audio } from "@/lib/audio/AudioDesk";
import { air } from "@/lib/scene/atmosphere";
import { canvasTexture, inchUV, lathe, tube, weld } from "@/lib/scene/build";
import { LAMP } from "@/lib/scene/dims";
import { mat } from "@/lib/scene/materials";
import { useDesk } from "@/lib/store";

const [BX, , BZ] = LAMP.base;
const [HX, HY, HZ] = LAMP.head;

/** Brass, a cased green glass shade, and a chain to pull. */
export function DeskLamp({ onToggle }: { onToggle: () => void }) {
  const chain = useRef<THREE.Group>(null!);
  const pull = useRef(0);
  const tilt = useMemo(() => {
    const aim = new THREE.Vector3(...LAMP.aim).sub(new THREE.Vector3(...LAMP.head)).normalize();
    const down = new THREE.Vector3(0, -1, 0);
    return new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(), new THREE.Quaternion().setFromUnitVectors(down, aim), 0.5);
  }, []);

  const g = useMemo(() => {
    const base = lathe([[0, 0], [2.5, 0], [2.62, 0.08], [2.6, 0.24], [2.35, 0.36], [1.9, 0.42], [1.1, 0.62], [0.62, 0.95], [0.4, 1.35], [0.34, 1.7], [0.44, 1.82], [0.44, 1.95], [0.26, 2.06], [0.24, 2.3]], 64, true, [BX, 0, BZ]);
    const neck = new THREE.Vector3(0, 1.62, 0).applyQuaternion(tilt).add(new THREE.Vector3(HX, HY, HZ));
    const post = tube([[BX, 2.1, BZ], [BX, 6, BZ], [BX, 10.6, BZ + 0.1], [BX - 0.12, 13.4, BZ + 1.1], [BX - 0.75, 15.0, BZ + 3.0], [neck.x + 0.55, neck.y + 0.95, neck.z - 1.1], [neck.x, neck.y, neck.z]], 0.2, 120, 16);
    const brass = inchUV(weld(base, post), 0.16);
    const gallery = inchUV(weld(lathe([[0, 1.72], [0.3, 1.7], [0.36, 1.5], [0.5, 1.4], [0.72, 1.18], [0.86, 1.1], [0.9, 0.98], [0.82, 0.95]], 48), lathe([[0.16, 0.95], [0.3, 0.9], [0.3, 0.3], [0.2, 0.25]], 24, false)), 0.2);
    const profile: [number, number][] = [[0.78, 1.06], [1.05, 1.02], [1.5, 0.78], [2.0, 0.3], [2.42, -0.34], [2.68, -0.98], [2.78, -1.3]];
    const shade = lathe(profile, 72);
    const inner = lathe(profile.map(([r, y]) => [r - 0.07, y - 0.02]), 72);
    const lip = new THREE.TorusGeometry(2.76, 0.055, 12, 72);
    lip.rotateX(Math.PI / 2);
    lip.translate(0, -1.31, 0);
    const bulb = lathe([[0, -0.72], [0.28, -0.62], [0.42, -0.3], [0.36, 0.02], [0.2, 0.3], [0.18, 0.4]], 32);
    const beads = weld(...Array.from({ length: 17 }, (_, i) => new THREE.SphereGeometry(0.045, 8, 6).translate(0, -i * 0.115, 0)), lathe([[0, 0.14], [0.08, 0.1], [0.13, -0.05], [0.1, -0.2], [0, -0.24]], 20, true, [0, -2.08, 0]));
    return { brass, gallery, shade, inner, lip, bulb, beads };
  }, [tilt]);

  const m = useMemo(() => {
    const glow = canvasTexture(4, 256, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); // lathe v runs from collar (0) to lip (1); canvas is flipped
      gr.addColorStop(0, "#7d7d7d"); gr.addColorStop(0.3, "#d6d6d6"); gr.addColorStop(0.62, "#ffffff"); gr.addColorStop(1, "#5a5a5a");
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    });
    return {
      glass: new THREE.MeshPhysicalMaterial({ color: "#0f4a30", roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, emissive: "#1f8f55", emissiveMap: glow, emissiveIntensity: 0, envMapIntensity: 1.4 }),
      opal: new THREE.MeshStandardMaterial({ color: "#e8e2d2", roughness: 0.5, side: THREE.BackSide, emissive: "#ffffff", emissiveIntensity: 0 }),
      bulb: new THREE.MeshBasicMaterial({ color: "#000", toneMapped: true }),
      halo: new THREE.SpriteMaterial({
        map: canvasTexture(256, 256, (c, w) => {
          const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
          gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(0.12, "rgba(255,255,255,0.34)"); gr.addColorStop(0.4, "rgba(255,255,255,0.08)"); gr.addColorStop(1, "rgba(255,255,255,0)");
          c.fillStyle = gr; c.fillRect(0, 0, w, w);
        }), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0,
      }),
    };
  }, []);

  const on = useDesk((s) => s.lamp.on && s.mode !== "threshold");
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    pull.current = 1;
    audio.lamp(on);
  }, [on]);

  useFrame((_, dt) => {
    const L = air.lamp;
    m.glass.emissiveIntensity = L ** 1.2 * 0.62;
    m.opal.emissive.copy(air.lampColor);
    m.opal.emissiveIntensity = L ** 1.3 * 5.5;
    m.bulb.color.copy(air.lampColor).multiplyScalar(0.08 + L * 26);
    m.halo.color.copy(air.lampColor);
    m.halo.opacity = L * 0.42;
    pull.current *= Math.exp(-dt * 3.2);
    const p = pull.current;
    chain.current.position.y = -0.36 - Math.max(0, p - 0.55) * 1.1;
    chain.current.rotation.z = Math.sin(air.time * 6.2) * p * 0.2 * (1 - Math.max(0, p - 0.7));
    chain.current.rotation.x = Math.cos(air.time * 5.1) * p * 0.12;
  });

  return (
    <group onPointerDown={(e) => { e.stopPropagation(); onToggle(); }} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
      <mesh geometry={g.brass} material={mat.brass()} castShadow receiveShadow />
      <group position={[HX, HY, HZ]} quaternion={tilt}>
        <mesh geometry={g.gallery} material={mat.brass()} />
        <mesh geometry={g.shade} material={m.glass} />
        <mesh geometry={g.inner} material={m.opal} />
        <mesh geometry={g.lip} material={mat.brass()} />
        <mesh geometry={g.bulb} material={m.bulb} />
        <sprite material={m.halo} scale={[17, 17, 1]} position={[0, -0.8, 0]} raycast={() => null} />
        <group ref={chain} position={[-0.55, -0.3, 0.55]}><mesh geometry={g.beads} material={mat.brass()} /></group>
      </group>
    </group>
  );
}
