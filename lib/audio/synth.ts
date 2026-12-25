/**
 * Every sound in the room, built from first principles: short noise bursts for
 * contact, damped sine modes for the metal, rubber and glass that ring after.
 * Pure functions over Float32Array, so they can run (and be tested) anywhere.
 */
export const RATE = 44100;
export type Rand = () => number;

export function mulberry(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const buf = (s: number) => new Float32Array(Math.ceil(s * RATE));

/** Add a damped sine. `d` is the time to fall by 60 dB. */
function mode(out: Float32Array, at: number, f: number, d: number, amp: number, phase = 0) {
  const i0 = Math.floor(at * RATE);
  const n = Math.min(out.length - i0, Math.ceil(d * 1.1 * RATE));
  const w = (2 * Math.PI * f) / RATE;
  const k = Math.exp(-6.9 / (d * RATE));
  let e = amp;
  for (let i = 0; i < n; i++) { out[i0 + i] += Math.sin(w * i + phase) * e; e *= k; }
}

/** Add a noise burst through a two-pole band-pass (lo..hi in Hz). */
function burst(out: Float32Array, r: Rand, at: number, d: number, amp: number, lo: number, hi: number, attack = 0.0004) {
  const i0 = Math.floor(at * RATE);
  const n = Math.min(out.length - i0, Math.ceil(d * 1.2 * RATE));
  const kl = 1 - Math.exp((-2 * Math.PI * hi) / RATE);
  const kh = 1 - Math.exp((-2 * Math.PI * lo) / RATE);
  const kd = Math.exp(-6.9 / (d * RATE));
  let l1 = 0, l2 = 0, h = 0, e = amp;
  for (let i = 0; i < n; i++) {
    const w = r() * 2 - 1;
    l1 += (w - l1) * kl; l2 += (l1 - l2) * kl; h += (l2 - h) * kh;
    out[i0 + i] += (l2 - h) * e * Math.min(1, i / (attack * RATE + 1)) * 2.2;
    e *= kd;
  }
}

function finish(out: Float32Array, peak: number, drive = 1.4): Float32Array {
  let m = 0;
  for (let i = 0; i < out.length; i++) m = Math.max(m, Math.abs(out[i]));
  const pre = m ? drive / m : 1;
  m = 0;
  for (let i = 0; i < out.length; i++) { out[i] = Math.tanh(out[i] * pre); m = Math.max(m, Math.abs(out[i])); }
  const g = m ? peak / m : 1;
  const tail = Math.min(out.length, 400);
  for (let i = 0; i < out.length; i++) out[i] *= g;
  for (let i = 0; i < tail; i++) out[out.length - 1 - i] *= i / tail;
  return out;
}

const vary = (r: Rand, x: number, k: number) => x * (1 + (r() * 2 - 1) * k);

/** Type slug through ribbon and paper onto rubber, then the escapement letting go. */
export function strike(seed: number): Float32Array {
  const r = mulberry(seed);
  const o = buf(0.24);
  burst(o, r, 0, 0.012, 0.16, 1800, 7000);
  const t = 0.005 + r() * 0.002;
  burst(o, r, t, vary(r, 0.026, 0.25), 0.9, 1500, 5200);
  burst(o, r, t, 0.05, 0.42, 180, 900);
  mode(o, t, vary(r, 176, 0.09), 0.085, 0.62);
  mode(o, t, vary(r, 402, 0.08), 0.05, 0.3);
  const metal = [1180, 1830, 2590, 3510, 4680, 6240];
  metal.forEach((f, i) => mode(o, t, vary(r, f, 0.05), vary(r, 0.11 - i * 0.012, 0.3), (0.17 * (0.7 + r() * 0.6)) / (1 + i * 0.42), r() * 6));
  const back = t + 0.03 + r() * 0.012;
  burst(o, r, back, 0.011, 0.2, 2200, 8000);
  mode(o, back, vary(r, 3050, 0.06), 0.035, 0.07);
  mode(o, back, vary(r, 940, 0.08), 0.04, 0.08);
  return finish(o, 0.82);
}

export function space(seed: number): Float32Array {
  const r = mulberry(seed + 900);
  const o = buf(0.24);
  burst(o, r, 0, 0.03, 0.55, 220, 1600);
  mode(o, 0, vary(r, 128, 0.08), 0.12, 0.7);
  mode(o, 0, vary(r, 318, 0.08), 0.07, 0.35);
  mode(o, 0.001, vary(r, 742, 0.06), 0.045, 0.16);
  const t = 0.036 + r() * 0.01;
  burst(o, r, t, 0.012, 0.3, 1800, 6500);
  mode(o, t, vary(r, 2250, 0.05), 0.045, 0.09);
  return finish(o, 0.62);
}

export function backspace(seed: number): Float32Array {
  const r = mulberry(seed + 1700);
  const o = buf(0.22);
  for (const [t, a] of [[0, 0.7], [0.042 + r() * 0.01, 1]] as const) {
    burst(o, r, t, 0.016, 0.6 * a, 900, 4200);
    mode(o, t, vary(r, 560, 0.05), 0.05, 0.3 * a);
    mode(o, t, vary(r, 1640, 0.05), 0.06, 0.18 * a);
    mode(o, t, vary(r, 2980, 0.05), 0.04, 0.08 * a);
  }
  return finish(o, 0.56);
}

export function ratchet(seed: number): Float32Array {
  const r = mulberry(seed + 2600);
  const o = buf(0.12);
  burst(o, r, 0, 0.009, 0.6, 1400, 6200);
  mode(o, 0, vary(r, 880, 0.06), 0.045, 0.3);
  mode(o, 0, vary(r, 2140, 0.06), 0.035, 0.2);
  mode(o, 0, vary(r, 3900, 0.06), 0.02, 0.1);
  return finish(o, 0.42);
}

/** Lever, ratchet, the carriage running home, and the stop. */
export function carriageReturn(seed: number, run: number): Float32Array {
  const r = mulberry(seed + 4000);
  const o = buf(run + 0.42);
  for (let i = 0; i < 2; i++) {
    burst(o, r, 0.008 + i * 0.03, 0.01, 0.4, 1300, 6000);
    mode(o, 0.008 + i * 0.03, vary(r, 910, 0.05), 0.05, 0.22);
  }
  const t0 = 0.055;
  const n = Math.floor(run * RATE);
  let l = 0, h = 0, next = 0, phase = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const v = Math.min(1, u * 5) * (1 - 0.35 * u);
    const w = r() * 2 - 1;
    l += (w - l) * (0.07 + 0.11 * v); h += (l - h) * 0.05;
    const j = Math.floor(t0 * RATE) + i;
    if (j < o.length) o[j] += (l - h) * 0.2 * v * (0.75 + 0.25 * Math.sin(phase));
    phase += (2 * Math.PI * (60 + 120 * v)) / RATE;
    if (i >= next) {
      const at = t0 + i / RATE;
      burst(o, r, at, 0.006, 0.17 * (0.6 + 0.6 * r()), 2200, 7500);
      mode(o, at, vary(r, 2650, 0.12), 0.018, 0.05);
      next = i + RATE / (26 + 62 * v) * (0.85 + 0.3 * r());
    }
  }
  const e = t0 + run;
  burst(o, r, e, 0.045, 0.95, 240, 2600);
  mode(o, e, vary(r, 96, 0.05), 0.2, 0.85);
  mode(o, e, vary(r, 238, 0.05), 0.12, 0.42);
  [1090, 1870, 2910, 4120].forEach((f, i) => mode(o, e, vary(r, f, 0.03), 0.17 - i * 0.03, 0.16 / (1 + i * 0.5)));
  burst(o, r, e + 0.034, 0.02, 0.22, 700, 3400);
  return finish(o, 0.74);
}

export function bell(): Float32Array {
  const r = mulberry(12);
  const o = buf(1.7);
  burst(o, r, 0, 0.006, 0.25, 3000, 9000);
  const f0 = 2217;
  ([[1, 1.5, 0.6], [1.004, 1.35, 0.3], [2.01, 0.85, 0.22], [2.74, 0.6, 0.2], [4.07, 0.32, 0.12], [5.43, 0.2, 0.07]] as const).forEach(([k, d, a]) => mode(o, 0.0005, f0 * k, d, a));
  return finish(o, 0.36, 1);
}

export function shift(seed: number, up: boolean): Float32Array {
  const r = mulberry(seed + 5200 + (up ? 50 : 0));
  const o = buf(0.18);
  burst(o, r, 0, 0.026, up ? 0.35 : 0.5, 200, 1900);
  mode(o, 0, vary(r, up ? 152 : 121, 0.05), 0.09, 0.55);
  mode(o, 0, vary(r, 690, 0.05), 0.04, 0.14);
  return finish(o, up ? 0.26 : 0.36);
}

export function paperFeed(seed: number, out: boolean): Float32Array {
  const r = mulberry(seed + 6100);
  const T = out ? 0.42 : 0.78;
  const o = buf(T + 0.12);
  let l = 0, h = 0, hh = 0;
  for (let i = 0; i < T * RATE; i++) {
    const u = i / (T * RATE);
    const env = Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 0.7;
    const w = r() * 2 - 1;
    const bright = out ? 0.25 + 0.5 * u : 0.32;
    l += (w - l) * bright; h += (l - h) * 0.12; hh += (h - hh) * 0.4;
    o[i] += (l - h) * (out ? 0.36 : 0.17) * env * (0.8 + 0.2 * Math.sin(i * 0.004 + 2 * Math.sin(i * 0.0007)));
  }
  let t = 0.01;
  while (t < T - 0.03) {
    const u = t / T;
    burst(o, r, t, 0.007, out ? 0.14 : 0.36, 1500, 6000);
    mode(o, t, vary(r, 900, 0.08), 0.03, out ? 0.05 : 0.15);
    t += out ? 0.018 + 0.01 * r() : 0.03 + 0.055 * Math.abs(u - 0.45) + 0.008 * r();
  }
  return finish(o, out ? 0.4 : 0.44);
}

export function lampClick(on: boolean): Float32Array {
  const r = mulberry(on ? 71 : 72);
  const o = buf(0.5);
  for (let i = 0; i < 5; i++) mode(o, i * 0.013 + r() * 0.006, 4300 + r() * 3600, 0.025, 0.09);
  burst(o, r, 0.075, 0.016, 0.7, 600, 3800);
  mode(o, 0.075, on ? 610 : 520, 0.06, 0.4);
  mode(o, 0.075, 1480, 0.045, 0.2);
  mode(o, 0.075, 205, 0.07, 0.34);
  for (let i = 0; i < 9; i++) mode(o, 0.14 + i * 0.024 + r() * 0.02, 4600 + r() * 3800, 0.03, 0.05 * (1 - i / 10));
  return finish(o, 0.5);
}

/** The machine settling: a spring, a bit of cooling metal. */
export function settle(seed: number): Float32Array {
  const r = mulberry(seed + 7300);
  const o = buf(0.5);
  mode(o, 0, vary(r, 1320, 0.2), 0.3, 0.2);
  mode(o, 0, vary(r, 2870, 0.2), 0.2, 0.12);
  burst(o, r, 0, 0.007, 0.3, 1500, 6000);
  if (r() > 0.4) burst(o, r, 0.09 + r() * 0.1, 0.007, 0.16, 1500, 6000);
  return finish(o, 0.12, 1);
}

export function tick(seed: number): Float32Array {
  const r = mulberry(seed + 7700);
  const o = buf(0.06);
  burst(o, r, 0, 0.005, 0.5, 2400, 7000);
  mode(o, 0, seed % 2 ? 2350 : 1980, 0.02, 0.2);
  return finish(o, 0.07, 1);
}

// ————— the world outside —————

/** Cross-fade the ends so a bed can loop without a seam. */
function seamless(x: Float32Array, over: number): Float32Array {
  const n = Math.floor(over * RATE);
  const out = x.slice(0, x.length - n);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    out[i] = x[i] * Math.sqrt(t) + x[x.length - n + i] * Math.sqrt(1 - t);
  }
  return out;
}

export function noiseBed(seed: number, secs: number, lo: number, hi: number): Float32Array {
  const r = mulberry(seed);
  const x = buf(secs + 1);
  const kl = 1 - Math.exp((-2 * Math.PI * hi) / RATE), kh = 1 - Math.exp((-2 * Math.PI * lo) / RATE);
  let b0 = 0, b1 = 0, b2 = 0, l = 0, h = 0;
  for (let i = 0; i < x.length; i++) {
    const w = r() * 2 - 1;
    b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527;
    const p = (b0 + b1 + b2 + w * 0.1848) * 0.2;
    l += (p - l) * kl; h += (l - h) * kh;
    x[i] = l - h;
  }
  return seamless(x, 1);
}

export function rainBed(seed: number, secs = 11): [Float32Array, Float32Array] {
  const r = mulberry(seed);
  const L = buf(secs + 1), R = buf(secs + 1);
  const a = noiseBed(seed + 1, secs + 1, 420, 4200), b = noiseBed(seed + 2, secs + 1, 420, 4200), c = noiseBed(seed + 3, secs + 1, 60, 420);
  for (let i = 0; i < L.length; i++) {
    const swell = 0.86 + 0.14 * Math.sin((2 * Math.PI * i) / (RATE * secs));
    L[i] = (a[i % a.length] * 0.46 + c[i % c.length] * 0.75) * swell;
    R[i] = (b[i % b.length] * 0.46 + c[i % c.length] * 0.75) * swell;
  }
  // drops that hit this window rather than the street
  const drops = secs * 46;
  for (let k = 0; k < drops; k++) {
    const t = r() * (secs + 0.9), pan = r(), v = r() ** 3;
    const f = 900 + r() * 3400, d = 0.006 + r() * 0.016, amp = 0.05 + 0.24 * v;
    mode(L, t, f, d, amp * (1 - pan)); mode(R, t, f, d, amp * pan);
    if (v > 0.5) { mode(L, t, f * 0.4, d * 2, amp * 0.5 * (1 - pan)); mode(R, t, f * 0.4, d * 2, amp * 0.5 * pan); }
  }
  // and a gutter, somewhere to the left
  for (let t = 0.3; t < secs; t += 0.24 + r() * 0.6) {
    const f = 420 + r() * 380, n = Math.floor(0.06 * RATE), i0 = Math.floor(t * RATE), amp = 0.03 + r() * 0.05;
    let ph = 0;
    for (let i = 0; i < n; i++) {
      ph += (2 * Math.PI * f * (1 + (1.1 * i) / n)) / RATE;
      const e = Math.sin(ph) * amp * Math.exp((-5 * i) / n);
      L[i0 + i] += e; R[i0 + i] += e * 0.35;
    }
  }
  return [seamless(L, 1), seamless(R, 1)];
}

export function cricketBed(secs = 9): [Float32Array, Float32Array] {
  const r = mulberry(88);
  const L = buf(secs), R = buf(secs);
  for (const [f, pan, every, off, amp] of [[4280, 0.24, 0.62, 0.05, 0.07], [4710, 0.8, 0.9, 0.31, 0.045], [3960, 0.55, 1.5, 0.7, 0.025]] as const) {
    for (let t = off; t < secs - 0.4; t += every * (0.97 + 0.06 * r())) {
      if (r() < 0.06) continue;
      for (let p = 0; p < 4; p++) {
        const i0 = Math.floor((t + p * 0.034) * RATE), n = Math.floor(0.021 * RATE);
        for (let i = 0; i < n; i++) {
          const e = Math.sin((Math.PI * i) / n) ** 2 * amp * (0.6 + 0.13 * p) * Math.sin((2 * Math.PI * f * i) / RATE);
          L[i0 + i] += e * (1 - pan); R[i0 + i] += e * pan;
        }
      }
    }
  }
  return [L, R];
}

export function birdPhrase(seed: number): Float32Array {
  const r = mulberry(seed + 5);
  const kind = Math.floor(r() * 3);
  const notes = kind === 0 ? 3 + Math.floor(r() * 3) : kind === 1 ? 2 : 6 + Math.floor(r() * 6);
  const o = buf(2.2);
  let t = 0.02;
  const base = 2500 + r() * 1900;
  for (let k = 0; k < notes && t < 1.9; k++) {
    const d = kind === 2 ? 0.05 + r() * 0.03 : 0.1 + r() * 0.12;
    const f0 = base * (kind === 1 ? (k ? 0.8 : 1) : 0.88 + r() * 0.36), bend = (r() - 0.45) * (kind === 2 ? 0.5 : 0.28), trill = kind === 0 ? 26 + r() * 14 : 0;
    const n = Math.floor(d * RATE), i0 = Math.floor(t * RATE);
    let ph = 0;
    for (let i = 0; i < n && i0 + i < o.length; i++) {
      const u = i / n;
      ph += (2 * Math.PI * f0 * (1 + bend * (u - 0.3) + 0.03 * Math.sin((2 * Math.PI * trill * i) / RATE))) / RATE;
      o[i0 + i] += (Math.sin(ph) + 0.12 * Math.sin(2 * ph)) * Math.sin(Math.PI * u) ** 1.3 * 0.3;
    }
    t += d + (kind === 2 ? 0.03 : 0.06 + r() * 0.1);
  }
  return o;
}

export function thunder(seed: number): Float32Array {
  const r = mulberry(seed + 40);
  const T = 7;
  const o = buf(T);
  const bumps = Array.from({ length: 7 }, (_, i) => [i === 0 ? 0.05 : r() * 3.8, 0.25 + r() * 0.9, i === 0 ? 1 : 0.3 + r() * 0.7]);
  let b = 0, l = 0, l2 = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / RATE;
    b = (b + (r() * 2 - 1) * 0.02) / 1.012;
    let e = 0;
    for (const [at, d, a] of bumps) if (t > at) e += a * Math.min(1, (t - at) * 9) * Math.exp(-(t - at) / d);
    const k = 0.03 * Math.exp(-t / 2.4) + 0.006;
    l += (b * 14 - l) * k; l2 += (l - l2) * k * 2;
    o[i] = l2 * e * Math.min(1, (T - t) / 1.5);
  }
  return finish(o, 0.7, 1);
}

export function roomImpulse(secs = 0.5): [Float32Array, Float32Array] {
  const r = mulberry(3);
  const make = () => {
    const o = buf(secs);
    let l = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / RATE;
      l += (r() * 2 - 1 - l) * (0.5 * Math.exp(-t * 7) + 0.08);
      o[i] = l * Math.exp(-t * 13) * (t < 0.004 ? 0 : 1);
    }
    for (const [d, a] of [[0.0061, 0.5], [0.0113, 0.36], [0.0172, 0.3], [0.0267, 0.2]] as const) o[Math.floor((d + r() * 0.002) * RATE)] += a * (r() > 0.5 ? 1 : -1);
    return o;
  };
  return [make(), make()];
}
