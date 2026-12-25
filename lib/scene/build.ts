import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

type V2 = [number, number];
type V3 = [number, number, number];

export const box = (w: number, h: number, d: number, r = 0.04, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]) =>
  place(new RoundedBoxGeometry(w, h, d, r > 0.1 ? 3 : 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), at, rot);

export function place<T extends THREE.BufferGeometry>(g: T, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]): T {
  if (rot[0] || rot[1] || rot[2]) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
  g.translate(...at);
  return g;
}

/** Turned parts: a profile of [radius, height] spun about Y. */
export const lathe = (pts: V2[], seg = 40, smooth = true, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]) => {
  // close the profile along the axis; a clockwise one would come out inside out
  let area = 0;
  const loop: V2[] = [...pts, [0, pts[pts.length - 1][1]], [0, pts[0][1]]];
  loop.forEach(([x, y], i) => { const [u, v] = loop[(i + 1) % loop.length]; area += x * v - u * y; });
  const p = (area < 0 ? [...pts].reverse() : pts).map(([r, y]) => new THREE.Vector2(r, y));
  const curve = smooth ? new THREE.SplineCurve(p).getPoints(pts.length * 4) : p;
  return place(new THREE.LatheGeometry(curve.map((v) => new THREE.Vector2(Math.max(v.x, 0), v.y)), seg), at, rot);
};

export const rod = (r: number, len: number, axis: "x" | "y" | "z" = "x", at: V3 = [0, 0, 0], seg = 20, r2 = r) =>
  place(new THREE.CylinderGeometry(r2, r, len, seg), at, axis === "x" ? [0, 0, -Math.PI / 2] : axis === "z" ? [Math.PI / 2, 0, 0] : [0, 0, 0]);

export const tube = (pts: V3[], r: number, seg = 40, radial = 12, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, radial, closed);

/** A plate cut from a shape drawn in (z, y), given thickness along x. */
export function sidePlate(shape: THREE.Shape, thick: number, x: number, bevel = 0.05): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, thick - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 20 });
  g.translate(0, 0, bevel - thick / 2);
  g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)));
  g.translate(x, 0, 0);
  return g;
}

/** A plate cut from a shape drawn in (x, -z), lying flat with its top at y. */
export function flatPlate(shape: THREE.Shape, thick: number, y: number, bevel = 0.04, segs = 24): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, thick - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: segs });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y - thick + bevel, 0);
  return g;
}

/** A plate standing in the x–y plane, front face at z. */
export function frontPlate(shape: THREE.Shape, thick: number, z: number, bevel = 0.04, segs = 24): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, thick - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: segs });
  g.translate(0, 0, z - thick + bevel);
  return g;
}

export function roundedRect(x0: number, y0: number, x1: number, y1: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}

/** Merge parts that share a material. Everything becomes non-indexed so any mix will join. */
export function weld(...parts: (THREE.BufferGeometry | null | undefined | false)[]): THREE.BufferGeometry {
  const list = parts.filter(Boolean).map((g) => {
    const n = (g as THREE.BufferGeometry).index ? (g as THREE.BufferGeometry).toNonIndexed() : (g as THREE.BufferGeometry);
    for (const k of Object.keys(n.attributes)) if (!["position", "normal", "uv"].includes(k)) n.deleteAttribute(k);
    return n;
  });
  const out = mergeGeometries(list, false)!;
  list.forEach((g) => g.dispose());
  return out;
}

/** Project box-style UVs in inches, for parts that share one tiling texture. */
export function inchUV(g: THREE.BufferGeometry, scale = 0.12): THREE.BufferGeometry {
  const p = g.attributes.position, n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ax > ay && ax > az ? [p.getZ(i), p.getY(i)] : ay > az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

export const mirrorX = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const m = g.clone().applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));
  const n = m.index ? m.toNonIndexed() : m;
  for (const key of Object.keys(n.attributes)) {
    const a = n.attributes[key] as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) {
      const t = a.getComponent(i + 1, k);
      a.setComponent(i + 1, k, a.getComponent(i + 2, k));
      a.setComponent(i + 2, k, t);
    }
  }
  return n;
};

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}
