"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { air } from "@/lib/scene/atmosphere";
import { LAMP, WINDOW } from "@/lib/scene/dims";
import type { Machine } from "@/lib/scene/machine";

/** A tiny stand-in room, rendered into the reflections of nickel and enamel. */
function useReflections() {
  const { gl, scene } = useThree();
  const kit = useMemo(() => {
    const room = new THREE.Scene();
    const quad = (w: number, h: number, pos: [number, number, number], look: [number, number, number] = [0, 0, 0]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      m.position.set(...pos); m.lookAt(...look);
      room.add(m);
      return m.material as THREE.MeshBasicMaterial;
    };
    const shell = new THREE.Mesh(new THREE.BoxGeometry(30, 18, 30), new THREE.MeshBasicMaterial({ side: THREE.BackSide }));
    shell.position.y = 3;
    room.add(shell);
    const panes = [-3.2, 3.2].flatMap((x) => [1.6, 6.2].map((y) => quad(5.4, 3.8, [x, y, -11])));
    const lamp = quad(2.6, 1.5, [5.2, 6.4, 1.6]);
    const pool = quad(12, 7, [2, -5.4, 2]);
    const behind = quad(9, 4, [-6, 5, 13]);
    return { room, shell: shell.material, panes, lamp, pool, behind, pmrem: new THREE.PMREMGenerator(gl), target: null as THREE.WebGLRenderTarget | null, drift: -1, at: -1 };
  }, [gl]);

  useEffect(() => () => { kit.target?.dispose(); kit.pmrem.dispose(); scene.environment = null; }, [kit, scene]);

  return () => {
    if (kit.drift === air.drift || air.time - kit.at < 0.14) return;
    kit.drift = air.drift; kit.at = air.time;
    const p = air.p;
    const set = (m: THREE.MeshBasicMaterial, c: readonly number[], k: number) => m.color.setRGB(c[0] * k, c[1] * k, c[2] * k);
    set(kit.shell, p.fillSky, p.fill * 0.16 + 0.004);
    kit.panes.forEach((m, i) => set(m, p.glowColor, p.glow * (i % 2 ? 1.5 : 1.05) + 0.05));
    const l = air.lampColor;
    kit.lamp.color.setRGB(l.r, l.g, l.b).multiplyScalar(air.lamp * 15);
    kit.pool.color.setRGB(l.r * 0.5, l.g * 0.33, l.b * 0.2).multiplyScalar(air.lamp * 0.75);
    set(kit.behind, p.fillSky, p.fill * 0.9);
    const next = kit.pmrem.fromScene(kit.room, 0.025, 0.1, 60);
    kit.target?.dispose();
    kit.target = next;
    scene.environment = next.texture;
  };
}

export function Lighting({ machine, quality }: { machine: Machine; quality: number }) {
  const gl = useThree((s) => s.gl);
  const spot = useRef<THREE.SpotLight>(null!);
  const bounce = useRef<THREE.PointLight>(null!);
  const beam = useRef<THREE.DirectionalLight>(null!);
  const win = useRef<THREE.PointLight>(null!);
  const hemi = useRef<THREE.HemisphereLight>(null!);
  const reflect = useReflections();
  const lastShadow = useRef(-1);
  const frame = useRef(0);

  useEffect(() => {
    air.snap();
    for (const l of [spot.current, beam.current]) { l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; }
    spot.current.target.position.set(...LAMP.aim);
    spot.current.target.updateMatrixWorld();
    beam.current.target.position.set(0, 2.5, -3);
    beam.current.target.updateMatrixWorld();
  }, [gl]);

  useFrame((_, dt) => {
    air.step(dt);
    const p = air.p;
    const L = air.lamp;
    spot.current.intensity = L ** 1.35 * 520;
    spot.current.color.copy(air.lampColor).lerp(WHITE, 0.3); // the eye forgives some of a bulb's yellow
    bounce.current.intensity = L ** 1.3 * 105;
    bounce.current.color.copy(air.lampColor).lerp(WARM, 0.35);

    beam.current.position.set(p.beamX * 34, 4 + p.beamY * 30, -34);
    beam.current.intensity = p.beam + air.flash * 3.2;
    beam.current.color.setRGB(...p.beamColor).lerp(COLD, air.flash);
    win.current.intensity = (p.glow + air.flash * 4) * 58;
    win.current.color.setRGB(...p.glowColor).lerp(COLD, air.flash * 0.7);

    // light that has already been round the room once
    hemi.current.intensity = p.fill * 1.25 + L * 0.34 + air.flash * 0.25;
    const w = (L * 0.34) / (p.fill * 1.25 + L * 0.34 + 1e-4);
    hemi.current.color.setRGB(...p.fillSky).lerp(air.lampColor, w * 0.85);
    hemi.current.groundColor.setRGB(...p.fillFloor).lerp(FLOOR, w * 0.6);

    gl.toneMappingExposure = p.exposure * air.adapt;
    reflect();

    // shadows only need redrawing when something that casts them has moved
    const now = performance.now();
    const late = now - lastShadow.current > 1500;
    if (machine.moving || late) {
      // each light redraws only while it is bright enough for anyone to notice
      if (L > 0.02 || late) spot.current.shadow.needsUpdate = true;
      if (p.beam > 0.9 ? frame.current++ % 2 === 0 : late) beam.current.shadow.needsUpdate = true;
      if (late) lastShadow.current = now;
    }
  }, -1);

  const size = quality > 0 ? 2048 : 1024;
  return (
    <>
      <spotLight ref={spot} position={[...LAMP.head]} angle={1.3} penumbra={1} decay={2} distance={70} castShadow
        shadow-mapSize={[size, size]} shadow-bias={-0.0006} shadow-normalBias={0.02} shadow-radius={2.4} shadow-camera-near={2} shadow-camera-far={40} />
      <pointLight ref={bounce} position={[8.2, 9.6, -3.4]} decay={2} distance={50} />
      <directionalLight ref={beam} castShadow shadow-mapSize={[size, size]} shadow-bias={-0.0008} shadow-normalBias={0.03} shadow-radius={4}
        shadow-camera-left={-24} shadow-camera-right={24} shadow-camera-top={22} shadow-camera-bottom={-22} shadow-camera-near={6} shadow-camera-far={90} />
      <pointLight ref={win} position={[0, 11, WINDOW.z + 4.2]} decay={2} distance={60} />
      <hemisphereLight ref={hemi} />
    </>
  );
}
const WHITE = new THREE.Color("#fff6e6");
const WARM = new THREE.Color("#c98a4c");
const COLD = new THREE.Color("#dfe9ff");
const FLOOR = new THREE.Color("#5a3416");
