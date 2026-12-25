import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { hash } from "@/lib/paper/ink";

const CLOTH = ["#4b1f1a", "#22332b", "#1f2638", "#5a4524", "#2c2320", "#6b5a3e", "#3a2b3a", "#48503a", "#701f1c", "#26302f"];
interface Row { from: number; to: number; y: number; z: number; seed: number; loose?: boolean }

/** Rows of cloth-bound books: rounded spines, gilt rules, uneven heights. */
export function books(rows: Row[]): THREE.BufferGeometry {
  const out: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, c: THREE.Color) => {
    const n = g.index ? g.toNonIndexed() : g;
    const a = new Float32Array(n.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
    n.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return n;
  };
  const gilt = new THREE.Color("#9c7a3a");
  const leaves = new THREE.Color("#b9a67f");
  for (const r of rows) {
    let x = r.from;
    for (let i = 0; x < r.to; i++) {
      const w = 0.75 + hash(r.seed, i, 1) * 1.05;
      if (x + w > r.to + 0.2) break;
      const h = 6.9 + hash(r.seed, i, 2) * 2.7, d = 5.2 + hash(r.seed, i, 3) * 0.9;
      const lean = r.loose && x + w * 2.6 > r.to ? 0.13 : (hash(r.seed, i, 6) - 0.5) * 0.012;
      const c = new THREE.Color(CLOTH[Math.floor(hash(r.seed, i, 4) * CLOTH.length)]).multiplyScalar(0.75 + 0.5 * hash(r.seed, i, 5));
      const s = new THREE.Shape();
      const b = Math.min(0.22, w * 0.2);
      s.moveTo(-w / 2, -d); s.lineTo(w / 2, -d); s.lineTo(w / 2, -b);
      s.quadraticCurveTo(w * 0.42, 0, 0, 0.03); s.quadraticCurveTo(-w * 0.42, 0, -w / 2, -b); s.closePath();
      const cut = (y0: number, y1: number, grow: number, col: THREE.Color) => {
        const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 6 });
        g.scale(1 + grow, 1 + grow * 0.2, 1);
        // shape y → world +z, extrusion → world +y
        g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)));
        const ix = g.index ? g.toNonIndexed() : g;
        for (const k of ["position", "normal", "uv"]) {
          const a = ix.attributes[k] as THREE.BufferAttribute;
          for (let v = 0; v < a.count; v += 3) for (let q = 0; q < a.itemSize; q++) { const t = a.getComponent(v + 1, q); a.setComponent(v + 1, q, a.getComponent(v + 2, q)); a.setComponent(v + 2, q, t); }
        }
        ix.translate(0, y0, 0);
        const p = paint(ix, col);
        p.computeVertexNormals();
        return p;
      };
      const parts = [cut(0, h, 0, c)];
      const style = Math.floor(hash(r.seed, i, 7) * 3);
      const rules = style === 0 ? [0.12, 0.16, 0.8, 0.84] : style === 1 ? [0.1, 0.9] : [0.14, 0.62, 0.78, 0.86];
      for (const f of rules) parts.push(cut(h * f, h * f + 0.055, 0.012, gilt));
      // title, as the eye reads it from a chair: a block of worn gold
      for (let k = 0; k < 2 + style; k++) {
        const lw = w * (0.34 + 0.3 * hash(r.seed, i, 20 + k));
        const t = new THREE.PlaneGeometry(lw, 0.13);
        t.translate(0, h * 0.72 - k * 0.24, 0.045);
        parts.push(paint(t, gilt));
      }
      const page = new THREE.BoxGeometry(w * 0.86, 0.02, d * 0.94);
      page.translate(0, h - 0.0, -d / 2);
      parts.push(paint(page, leaves));
      const g = mergeGeometries(parts.map((q) => { for (const k of Object.keys(q.attributes)) if (!["position", "normal", "uv", "color"].includes(k)) q.deleteAttribute(k); return q; }))!;
      g.rotateZ(lean);
      g.translate(x + w / 2 + (lean > 0.1 ? 0.6 : 0), r.y + Math.abs(lean) * w * 0.5, r.z - hash(r.seed, i, 8) * 0.4);
      out.push(g);
      x += w - 0.015;
    }
  }
  return mergeGeometries(out)!;
}
