"use client";
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { TYPEBARS } from "@/lib/engine/keyboard";
import { box, weld } from "@/lib/scene/build";
import { BASKET, TYPE } from "@/lib/scene/dims";
import type { Machine } from "@/lib/scene/machine";
import { mat } from "@/lib/scene/materials";

/** Forty-four bars hinged on one arc, every one of them aimed at the same spot. */
export function TypeBasket({ machine }: { machine: Machine }) {
  const bars = useRef<THREE.InstancedMesh>(null!);
  const slugs = useRef<THREE.InstancedMesh>(null!);
  const drawn = useRef(new Float32Array(TYPEBARS).fill(-1));
  const basket = useRef(-1);

  const g = useMemo(() => {
    const L = BASKET.reach;
    const bar = weld(box(0.04, L * 0.55, 0.2, 0.012, [0, L * 0.27, 0]), box(0.034, L * 0.5, 0.13, 0.012, [0, L * 0.72, 0.02]));
    const slug = box(0.105, 0.3, 0.15, 0.02, [0, L - 0.13, -0.01]);
    return { bar, slug };
  }, []);

  const frames = useMemo(() => Array.from({ length: TYPEBARS }, (_, i) => {
    const a = -BASKET.spread + (2 * BASKET.spread * i) / (TYPEBARS - 1);
    return {
      pivot: new THREE.Vector3(BASKET.reach * Math.sin(a), TYPE.y - BASKET.reach * Math.cos(a), TYPE.z + 0.1),
      inward: new THREE.Vector3(-Math.sin(a), Math.cos(a), 0),
      axis: new THREE.Vector3(Math.cos(a), Math.sin(a), 0),
    };
  }), []);

  const t = useMemo(() => ({ m: new THREE.Matrix4(), dir: new THREE.Vector3(), z: new THREE.Vector3(), fwd: new THREE.Vector3(0, 0, 1) }), []);

  const update = (force: boolean) => {
    let dirty = false;
    const drop = machine.basket * 0.07;
    if (Math.abs(basket.current - drop) > 0.0005) { basket.current = drop; force = true; }
    frames.forEach((f, i) => {
      const v = machine.bars[i];
      if (!force && v === drawn.current[i]) return;
      drawn.current[i] = v;
      dirty = true;
      const th = BASKET.rest * (1 - v);
      t.dir.copy(f.inward).multiplyScalar(Math.cos(th)).addScaledVector(t.fwd, Math.sin(th));
      t.z.crossVectors(f.axis, t.dir);
      t.m.makeBasis(f.axis, t.dir, t.z);
      t.m.setPosition(f.pivot.x, f.pivot.y - drop * (1 - v), f.pivot.z);
      bars.current.setMatrixAt(i, t.m);
      slugs.current.setMatrixAt(i, t.m);
    });
    if (dirty) bars.current.instanceMatrix.needsUpdate = slugs.current.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(() => { update(true); bars.current.frustumCulled = slugs.current.frustumCulled = false; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useFrame(() => update(false));

  return (
    <group>
      <instancedMesh ref={bars} args={[g.bar, mat.steel(), TYPEBARS]} castShadow receiveShadow />
      <instancedMesh ref={slugs} args={[g.slug, mat.nickel(), TYPEBARS]} castShadow receiveShadow />
    </group>
  );
}
