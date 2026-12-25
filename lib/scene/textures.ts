import * as THREE from "three";
import { asset } from "../assets";

const loader = () => new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture>();

function load(name: string, o: { srgb?: boolean; repeat?: [number, number]; key?: string; flipY?: boolean } = {}): THREE.Texture {
  const key = o.key ?? name;
  const hit = cache.get(key);
  if (hit) return hit;
  const t = loader().load(asset(`textures/${name}`));
  t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (o.repeat) t.repeat.set(...o.repeat);
  if (o.flipY === false) t.flipY = false;
  cache.set(key, t);
  return t;
}

export const tex = {
  desk: () => load("desk.webp", { srgb: true }),
  deskRough: () => load("desk-rh.webp"),
  wallpaper: () => load("wallpaper.webp", { srgb: true }),
  linen: () => load("linen.webp"),
  smudge: () => load("smudge.webp"),
  paper: () => load("paper.webp", { srgb: true }),
  townA: () => load("town-a.webp"),
  townB: () => load("town-b.webp"),
  townC: () => load("town-c.webp"),
};
