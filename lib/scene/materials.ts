import * as THREE from "three";
import { tex } from "./textures";

/** One shared set. Each getter builds on first use, once a WebGL context exists. */
const memo = <T>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };

export const mat = {
  /** Bottle-green stove enamel, handled for decades. */
  enamel: memo(() => new THREE.MeshPhysicalMaterial({
    color: "#1c4231", roughness: 0.55, roughnessMap: tex.smudge(), metalness: 0.0, clearcoat: 0.9, clearcoatRoughness: 0.15, envMapIntensity: 1.1,
  })),
  well: memo(() => new THREE.MeshStandardMaterial({ color: "#0b0c0a", roughness: 0.9, envMapIntensity: 0.12 })),
  trough: memo(() => new THREE.MeshStandardMaterial({ color: "#0a0b0a", roughness: 0.7, metalness: 0.3, side: THREE.DoubleSide, envMapIntensity: 0.18 })),
  nickel: memo(() => new THREE.MeshStandardMaterial({ color: "#c6bfae", metalness: 1, roughness: 0.42, roughnessMap: tex.smudge(), envMapIntensity: 1.25 })),
  steel: memo(() => new THREE.MeshStandardMaterial({ color: "#7d7a72", metalness: 1, roughness: 0.62, roughnessMap: tex.smudge(), envMapIntensity: 0.9 })),
  darkSteel: memo(() => new THREE.MeshStandardMaterial({ color: "#3a3834", metalness: 0.9, roughness: 0.55, envMapIntensity: 0.55 })),
  rubber: memo(() => new THREE.MeshStandardMaterial({ color: "#1a1917", roughness: 0.82, envMapIntensity: 0.5 })),
  bakelite: memo(() => new THREE.MeshPhysicalMaterial({ color: "#150f0c", roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1 })),
  brass: memo(() => new THREE.MeshStandardMaterial({ color: "#b0823c", metalness: 1, roughness: 0.42, roughnessMap: tex.smudge(), envMapIntensity: 1.2 })),
  felt: memo(() => new THREE.MeshStandardMaterial({ color: "#3a1512", roughness: 1, envMapIntensity: 0.2 })),
};
