"use client";
import { useMemo } from "react";
import * as THREE from "three";
import { box, canvasTexture, inchUV, roundedRect, weld } from "@/lib/scene/build";
import { WINDOW as W } from "@/lib/scene/dims";
import { tex } from "@/lib/scene/textures";
import { books } from "./books";

/** Soft darkness where things stand on the desk. */
export function ContactShadow({ at, size, strength = 0.8, rot = 0 }: { at: [number, number]; size: [number, number]; strength?: number; rot?: number }) {
  const map = useMemo(() => canvasTexture(128, 128, (g, w) => {
    g.filter = "blur(11px)";
    g.fillStyle = "#000";
    g.fillRect(w * 0.2, w * 0.2, w * 0.6, w * 0.6);
  }), []);
  return (
    <mesh position={[at[0], 0.012, at[1]]} rotation={[-Math.PI / 2, 0, rot]} raycast={() => null}>
      <planeGeometry args={[size[0] / 0.68, size[1] / 0.68]} />
      <meshBasicMaterial map={map} transparent opacity={strength} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

export function Room() {
  const desk = useMemo(() => {
    const s = roundedRect(-33, -19.2, 33, 15.6, 0.3);
    const top = new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.22, bevelSegments: 5 });
    top.rotateX(-Math.PI / 2);
    top.translate(0, -1.32, 0);
    const p = top.attributes.position, uv = top.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 66 + 0.5, (-p.getZ(i) - p.getY(i) * 0.6) / 33 + 0.62);
    return top;
  }, []);
  const deskMat = useMemo(() => {
    const rough = tex.deskRough();
    return new THREE.MeshPhysicalMaterial({ map: tex.desk(), roughnessMap: rough, color: new THREE.Color(1.36, 1.86, 1.98), roughness: 1.15, bumpMap: rough, bumpScale: 0.45, clearcoat: 0.16, clearcoatRoughness: 0.5, envMapIntensity: 0.4 });
  }, []);

  const wall = useMemo(() => {
    const quad = (x0: number, y0: number, x1: number, y1: number) => {
      const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, W.z + 0.3);
      return g;
    };
    const g = weld(quad(-60, -30, W.left - 0.6, 50), quad(W.right + 0.6, -30, 60, 50), quad(W.left - 0.6, W.top, W.right + 0.6, 50), quad(W.left - 0.6, -30, W.right + 0.6, W.sill));
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 15, p.getY(i) / 15);
    return g;
  }, []);
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex.wallpaper(), color: new THREE.Color(1.35, 1.3, 1.15), roughness: 0.95, envMapIntensity: 0.3 }), []);

  const shelf = useMemo(() => {
    const boards = [11.6, 22.4].map((y) => box(19, 0.8, 5.4, 0.1, [-32.6, y, W.z + 2.9]));
    return inchUV(weld(...boards, box(0.8, 40, 5.4, 0.1, [-23.2, 12, W.z + 2.9])), 0.03);
  }, []);
  const shelfMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex.desk(), color: "#8d7a68", roughness: 0.7, envMapIntensity: 0.4 }), []);
  const shelved = useMemo(() => books([
    { from: -40, to: -24, y: 12.0, z: W.z + 5, seed: 5 },
    { from: -40, to: -24, y: 0.0, z: W.z + 5, seed: 21 },
    { from: -17.4, to: -9.6, y: 0, z: -8.5, seed: 47, loose: true },
  ]), []);
  const bookMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, envMapIntensity: 0.5 }), []);

  return (
    <group>
      <mesh geometry={desk} material={deskMat} receiveShadow />
      <mesh geometry={wall} material={wallMat} receiveShadow />
      <mesh geometry={shelf} material={shelfMat} receiveShadow castShadow />
      <mesh geometry={shelved} material={bookMat} receiveShadow castShadow />
      <ContactShadow at={[0, 0.3]} size={[13.6, 12.6]} strength={0.92} />
      <ContactShadow at={[-13.5, -10.9]} size={[9, 6.6]} strength={0.75} />
      <ContactShadow at={[10.9, -4.6]} size={[6, 6]} strength={0.6} />
    </group>
  );
}
