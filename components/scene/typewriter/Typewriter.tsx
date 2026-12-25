"use client";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type * as THREE from "three";
import type { TypingEngine } from "@/lib/engine/TypingEngine";
import type { Machine } from "@/lib/scene/machine";
import { Body } from "./Body";
import { Carriage } from "./Carriage";
import { Keys } from "./Keys";
import { Ribbon } from "./Ribbon";
import { TypeBasket } from "./TypeBasket";

export interface Hands {
  /** A key was touched rather than pressed. */
  tap: (index: number) => void;
  /** The writer pointed at a spot on the page. */
  place: (index: number) => void;
  /** The return lever was thrown. */
  lineReturn: () => void;
}

export function Typewriter({ machine, engine, hands }: { machine: Machine; engine: TypingEngine; hands: Hands }) {
  const root = useRef<THREE.Group>(null!);
  useFrame((_, dt) => {
    machine.step(dt);
    const s = machine.shake;
    root.current.position.set(Math.sin(machine.clock * 91) * s * 0.0035, Math.sin(machine.clock * 133) * s * 0.004, 0);
  }, -2);
  return (
    <group ref={root}>
      <Body />
      <Keys machine={machine} onTap={hands.tap} />
      <TypeBasket machine={machine} />
      <Ribbon machine={machine} />
      <Carriage machine={machine} engine={engine} onPlace={hands.place} onReturn={hands.lineReturn} />
    </group>
  );
}
