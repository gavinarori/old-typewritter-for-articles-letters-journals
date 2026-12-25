"use client";
import { useMemo } from "react";
import * as THREE from "three";
import { box, canvasTexture, flatPlate, frontPlate, inchUV, lathe, mirrorX, rod, roundedRect, sidePlate, tube, weld } from "@/lib/scene/build";
import { BASKET, TYPE } from "@/lib/scene/dims";
import { mat } from "@/lib/scene/materials";

const S = THREE.Shape;

/** The fixed casting: pan, cheeks, ribbon cover, basket well, front lip. */
function enamelGeometry() {
  const pan = flatPlate(roundedRect(-5.95, -6.75, 5.95, 4.1, 0.9), 0.95, 1.35, 0.16);

  const cheek = new S();
  cheek.moveTo(6.72, 0.9);
  cheek.lineTo(6.78, 1.5);
  cheek.bezierCurveTo(6.8, 1.95, 6.3, 2.12, 5.9, 2.3);
  cheek.lineTo(2.9, 3.72);
  cheek.bezierCurveTo(2.35, 3.98, 2.1, 4.12, 1.5, 4.12);
  cheek.lineTo(-2.7, 4.12);
  cheek.bezierCurveTo(-3.7, 4.12, -4.05, 3.6, -4.08, 2.7);
  cheek.lineTo(-4.1, 0.9);
  cheek.closePath();
  const right = sidePlate(cheek, 0.52, 5.7, 0.13);

  // ribbon cover, open over the basket
  const cover = roundedRect(-5.5, -2.42, 5.5, 0.55, 0.1);
  const cut = new THREE.Path();
  cut.moveTo(-2.86, -2.5); cut.lineTo(-2.86, 0.7); cut.lineTo(2.86, 0.7); cut.lineTo(2.86, -2.5); cut.closePath();
  const half = new S();
  half.moveTo(2.86, 0.52);
  half.lineTo(5.5, 0.52);
  half.lineTo(5.5, -2.45);
  half.lineTo(3.3, -2.45);
  half.quadraticCurveTo(2.86, -2.45, 2.86, -2.0);
  half.closePath();
  const well = new THREE.Path();
  well.absarc(4.18, -0.95, 1.12, 0, Math.PI * 2, true);
  half.holes.push(well);
  const coverR = flatPlate(half, 0.16, 4.08, 0.05, 48);

  // skirt below it, scooped for the basket
  const R = BASKET.reach + 0.06;
  const y0 = 2.6, y1 = 4.0;
  const xAt = (y: number) => Math.sqrt(R * R - (TYPE.y - y) ** 2);
  const skirt = new S();
  skirt.moveTo(xAt(y1), y1);
  skirt.lineTo(5.5, y1); skirt.lineTo(5.5, y0); skirt.lineTo(xAt(y0), y0);
  for (let i = 1; i <= 16; i++) { const y = y0 + ((y1 - y0) * i) / 16; skirt.lineTo(xAt(y), y); }
  const skirtR = frontPlate(skirt, 0.16, 2.48, 0.05);

  const lip = box(11.1, 0.62, 0.62, 0.26, [0, 1.46, 6.62]);
  const rear = box(11, 1.6, 0.3, 0.12, [0, 3.0, -3.85]);
  return inchUV(weld(pan, right, mirrorX(right), coverR, mirrorX(coverR), skirtR, mirrorX(skirtR), lip, rear));
}

function wellGeometry() {
  const slope = Math.atan2(1.55, 4.1);
  const floor = box(10.9, 0.12, 4.6, 0.02, [0, 1.72, 4.45], [slope, 0, 0]);
  const under = box(10.9, 0.5, 5.6, 0.05, [0, 1.6, -0.7]);
  const spoolFloor = box(2.5, 0.06, 2.6, 0.02, [4.18, 3.55, 0.95]);
  // closes the machine behind the segment, so the desk never shows through it
  const bulkhead = box(10.9, 2.1, 0.12, 0.02, [0, 2.7, -0.95]);
  const deck = box(10.9, 0.1, 2.8, 0.02, [0, 3.72, -2.3]);
  return weld(floor, under, spoolFloor, mirrorX(spoolFloor), bulkhead, deck);
}

function troughGeometry() {
  // half-cylinder lining the basket
  const g = new THREE.CylinderGeometry(BASKET.reach + 0.12, BASKET.reach + 0.12, 3.1, 40, 1, true, -1.15, 2.3);
  g.rotateX(Math.PI / 2);
  g.applyMatrix4(new THREE.Matrix4().makeRotationZ(0));
  g.translate(0, TYPE.y, 0.86);
  return g;
}

function nickelGeometry() {
  // segment: the slotted arc every type bar hinges on
  const seg = new S();
  const a = BASKET.spread + 0.09;
  const arc = (r: number, from: number, to: number, first: boolean) => {
    for (let i = 0; i <= 72; i++) {
      const t = from + ((to - from) * i) / 72;
      const x = r * Math.sin(t), y = TYPE.y - r * Math.cos(t);
      if (first && i === 0) seg.moveTo(x, y); else seg.lineTo(x, y);
    }
  };
  arc(BASKET.reach + 0.22, -a, a, true);
  arc(BASKET.reach - 0.2, a, -a, false);
  seg.closePath();
  const segment = frontPlate(seg, 0.34, -0.42, 0.03);

  const rails = [rod(0.13, 11.2, "x", [0, 4.06, -1.35]), rod(0.13, 11.2, "x", [0, 4.06, -2.95])];
  const trim = rod(0.035, 10.6, "x", [0, 1.79, 6.66], 10);
  const posts = [rod(0.07, 0.9, "y", [2.35, 4.45, -0.28]), lathe([[0, 0.09], [0.1, 0.08], [0.12, 0], [0.09, -0.03]], 16, false, [2.35, 4.92, -0.28])];
  const screws = [[5.2, 4.1, 2.1], [5.2, 4.1, -0.3], [3.15, 4.1, 2.1]].map(([x, y, z]) => lathe([[0, 0.05], [0.07, 0.045], [0.1, 0.01], [0.1, -0.02]], 16, false, [x, y, z]));
  const fixed = weld(...posts, ...screws);
  return inchUV(weld(segment, ...rails, trim, fixed.clone(), mirrorX(fixed)), 0.2);
}

function restGeometry() {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const t = -BASKET.spread - 0.08 + ((BASKET.spread * 2 + 0.16) * i) / 24;
    pts.push([(BASKET.reach + 0.03) * Math.sin(t), TYPE.y - (BASKET.reach + 0.03) * Math.cos(t), 1.72]);
  }
  return tube(pts, 0.1, 48, 10);
}

/** Gold leaf, rubbed thin where a sleeve would catch it. */
function decalTexture() {
  return canvasTexture(1024, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#d9b25f";
    g.font = 'italic 176px "Nightjar Goudy", Georgia, serif';
    g.fillText("Nightjar", w / 2, h * 0.47);
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 900; i++) {
      g.globalAlpha = Math.random() * 0.5;
      g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 14, 1 + Math.random() * 1.6);
    }
  });
}

export function Body() {
  const g = useMemo(() => ({ enamel: enamelGeometry(), well: wellGeometry(), trough: troughGeometry(), nickel: nickelGeometry(), rest: restGeometry() }), []);
  const decal = useMemo(() => { const map = decalTexture(); return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.1, transparent: true, metalness: 0.35, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }); }, []);
  const feet = useMemo(() => weld(...[[-5, 5.6], [5, 5.6], [-5, -3.2], [5, -3.2]].map(([x, z]) => rod(0.5, 0.42, "y", [x, 0.21, z], 24))), []);
  return (
    <group>
      <mesh geometry={g.enamel} material={mat.enamel()} castShadow receiveShadow />
      <mesh geometry={g.well} material={mat.well()} receiveShadow />
      <mesh geometry={g.trough} material={mat.trough()} receiveShadow />
      <mesh geometry={g.nickel} material={mat.nickel()} castShadow receiveShadow />
      <mesh geometry={g.rest} material={mat.felt()} receiveShadow />
      <mesh geometry={feet} material={mat.rubber()} castShadow />
      <mesh material={decal} position={[4.0, 3.62, 2.492]}><planeGeometry args={[2.1, 0.525]} /></mesh>
      <mesh material={decal} position={[0, 1.46, 6.94]}><planeGeometry args={[2.3, 0.575]} /></mesh>
    </group>
  );
}
