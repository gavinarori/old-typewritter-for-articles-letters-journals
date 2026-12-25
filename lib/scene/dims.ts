import { PAGE } from "../paper/page";

/** Everything in the room is measured in inches, desk top at y = 0. */
export const PLATEN = { y: 5.2, z: -1.65, r: 0.8, half: 4.9 };
/** Where type meets paper. */
export const TYPE = { x: 0, y: PLATEN.y, z: PLATEN.z + PLATEN.r + 0.012 };
export const BASKET = { reach: 2.9, spread: (56 * Math.PI) / 180, rest: 1.44 };
export const KEY = { pitch: 0.75, radius: 0.285, travel: 0.2, tilt: 0.2 };
export const ROW_POS: [y: number, z: number][] = [
  [3.5, 2.86],
  [3.13, 3.61],
  [2.76, 4.36],
  [2.39, 5.11],
  [1.98, 5.92],
];
export const WINDOW = { z: -17, left: -10.6, right: 10.6, sill: 2.4, top: 31 };
export const LAMP = { base: [10.9, 0, -4.6] as const, head: [8.3, 12.6, 2.2] as const, aim: [0.2, 3.9, 0.4] as const };
export const HALF_TRAVEL = (PAGE.cols / 2) * PAGE.pitch;
export const PAPER_R = PLATEN.r + 0.014;

const LEAN = 0.4;
const STRAIGHT = 4.2;
const CURL_R = 2.7;
const BACK = 1.36;

/**
 * The path a sheet takes through the machine, as a function of distance `s`
 * from the type point: positive is up the front, negative is round the back.
 * Writes [y, z, normalY, normalZ].
 */
export function paperPath(s: number, uncurl: number, out: number[]): void {
  const { y: cy, z: cz } = PLATEN;
  const r = PAPER_R;
  if (s >= 0) {
    const a = Math.min(s / r, LEAN);
    let y = cy + r * Math.sin(a);
    let z = cz + r * Math.cos(a);
    let th = a;
    const s1 = s - LEAN * r;
    if (s1 > 0) {
      const l = Math.min(s1, STRAIGHT);
      y += Math.cos(LEAN) * l;
      z -= Math.sin(LEAN) * l;
      const s2 = s1 - STRAIGHT;
      if (s2 > 0) {
        // curl tightens gradually, so the eye never finds where it starts
        const R = CURL_R / Math.max(0.02, 1 - uncurl);
        const n = 14;
        const ds = s2 / n;
        for (let i = 0; i < n; i++) {
          th = LEAN + ((i + 0.5) * ds) / R * Math.min(1, ((i + 0.5) * ds) / 1.6);
          y += Math.cos(th) * ds;
          z -= Math.sin(th) * ds;
        }
      }
    }
    out[0] = y; out[1] = z; out[2] = Math.sin(th); out[3] = Math.cos(th);
    return;
  }
  const leave = -(Math.PI - BACK);
  const a = Math.max(s / r, leave);
  let y = cy + r * Math.sin(a);
  let z = cz + r * Math.cos(a);
  let ny = Math.sin(a), nz = Math.cos(a);
  const rest = -(s - leave * r);
  if (rest > 0) {
    const n = 14, ds = rest / n;
    let th = BACK;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * ds;
      th = BACK + Math.max(0, u - 1.1) * 0.13;
      y += Math.cos(th) * ds;
      z -= Math.sin(th) * ds;
    }
    ny = -Math.sin(th); nz = -Math.cos(th);
  }
  out[0] = y; out[1] = z; out[2] = ny; out[3] = nz;
}
