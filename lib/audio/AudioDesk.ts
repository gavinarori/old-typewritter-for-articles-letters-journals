import type { EnvId, EnvParams } from "../environments";
import { ENVIRONMENTS } from "../environments";
import type { Preferences } from "../store";
import * as S from "./synth";

type Bank = Float32Array[];
type Stereo = [Float32Array, Float32Array];

const TYPES = 12;

/**
 * The sound of the room. Nothing plays, and no AudioContext exists, until
 * `wake()` is called from a real gesture. If Web Audio is missing every method
 * is a no-op, so callers never need to check.
 */
class AudioDesk {
  readonly available = typeof window !== "undefined" && ("AudioContext" in window || "webkitAudioContext" in window);
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private machine!: GainNode;
  private world!: GainNode;
  private wet!: GainNode;
  private beds = new Map<string, GainNode>();
  private banks: Record<string, Bank> = {};
  private stereo = new Map<string, Stereo>();
  private cache = new Map<Float32Array | Stereo, AudioBuffer>();
  private last: Record<string, number> = {};
  private env: EnvId = "rain";
  private prefs: Preferences["sound"] = { muted: false, typing: true, machine: 0.7, ambience: 0.55, bell: true };
  private timers: ReturnType<typeof setTimeout>[] = [];
  private lastTouch = 0;
  private away = false;

  /** Build sample data ahead of time, a slice per idle moment. Needs no gesture. */
  prepare() {
    if (!this.available || this.banks.strike) return;
    const jobs: (() => void)[] = [];
    const bank = (name: string, n: number, make: (i: number) => Float32Array) => {
      this.banks[name] = [];
      for (let i = 0; i < n; i++) jobs.push(() => void this.banks[name].push(make(i)));
    };
    bank("strike", TYPES, (i) => S.strike(i * 17 + 3));
    bank("space", 4, (i) => S.space(i));
    bank("back", 3, (i) => S.backspace(i));
    bank("ratchet", 4, (i) => S.ratchet(i));
    bank("return", 3, (i) => S.carriageReturn(i, [0.14, 0.26, 0.4][i]));
    bank("bell", 1, () => S.bell());
    bank("shiftDown", 2, (i) => S.shift(i, false));
    bank("shiftUp", 2, (i) => S.shift(i, true));
    bank("feed", 1, (i) => S.paperFeed(i, false));
    bank("pull", 1, (i) => S.paperFeed(i, true));
    bank("lampOn", 1, () => S.lampClick(true));
    bank("lampOff", 1, () => S.lampClick(false));
    bank("settle", 3, (i) => S.settle(i));
    bank("tick", 2, (i) => S.tick(i));
    bank("bird", 9, (i) => S.birdPhrase(i * 13));
    bank("thunder", 2, (i) => S.thunder(i));
    const idle: (f: () => void) => void = "requestIdleCallback" in window ? (f) => window.requestIdleCallback(() => f(), { timeout: 300 }) : (f) => setTimeout(f, 12);
    const step = () => {
      const t = performance.now();
      while (jobs.length && performance.now() - t < 7) jobs.shift()!();
      if (jobs.length) idle(step);
    };
    idle(step);
  }

  /** Call from a pointer or key handler. */
  wake() {
    if (!this.available) return;
    if (!this.ctx) {
      try { this.build(); } catch { this.ctx = null; return; }
    }
    if (this.ctx!.state === "suspended" && !this.away) void this.ctx!.resume();
    this.lastTouch = performance.now();
  }

  private build() {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const c = (this.ctx = new AC({ latencyHint: "interactive" }));
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -14; limiter.knee.value = 10; limiter.ratio.value = 5; limiter.attack.value = 0.002; limiter.release.value = 0.12;
    this.master = c.createGain(); this.master.gain.value = 0;
    this.machine = c.createGain(); this.world = c.createGain(); this.wet = c.createGain();
    this.machine.gain.value = this.world.gain.value = 0; this.wet.gain.value = 0.34;
    const room = c.createConvolver();
    room.buffer = this.toBuffer(S.roomImpulse());
    this.machine.connect(this.master); this.machine.connect(this.wet).connect(room).connect(this.master);
    this.world.connect(this.master);
    this.master.connect(limiter).connect(c.destination);
    this.apply(this.prefs);
    this.setEnvironment(this.env);
    this.scheduleSettle(); this.scheduleTick(); this.scheduleBird();
    document.addEventListener("visibilitychange", () => {
      this.away = document.visibilityState === "hidden";
      if (this.away) void this.ctx?.suspend(); else void this.ctx?.resume();
    });
  }

  private toBuffer(d: Float32Array | Stereo): AudioBuffer {
    const hit = this.cache.get(d);
    if (hit) return hit;
    const ch = Array.isArray(d) ? d : [d];
    const b = this.ctx!.createBuffer(ch.length, ch[0].length, S.RATE);
    ch.forEach((x, i) => b.getChannelData(i).set(x));
    this.cache.set(d, b);
    return b;
  }

  private ease(p: AudioParam, v: number, t = 0.25) {
    p.cancelScheduledValues(this.ctx!.currentTime);
    p.setTargetAtTime(v, this.ctx!.currentTime, t);
  }

  apply(p: Preferences["sound"]) {
    this.prefs = p;
    if (!this.ctx) return;
    this.ease(this.master.gain, p.muted ? 0 : 1, 0.12);
    // squared, so the slider feels even to the ear
    this.ease(this.machine.gain, p.machine ** 2 * 1.5, 0.08);
    this.ease(this.world.gain, p.ambience ** 2 * 1.8, 0.3);
  }

  private play(name: string, o: { gain?: number; pan?: number; rate?: number; at?: number; bus?: GainNode } = {}) {
    const bank = this.banks[name];
    if (!this.ctx || this.ctx.state !== "running" || !bank?.length) return;
    let i = Math.floor(Math.random() * bank.length);
    if (bank.length > 1 && i === this.last[name]) i = (i + 1) % bank.length;
    this.last[name] = i;
    this.fire(bank[i], o);
  }

  private fire(data: Float32Array, { gain = 1, pan = 0, rate = 1, at = 0, bus = this.machine }: { gain?: number; pan?: number; rate?: number; at?: number; bus?: GainNode }) {
    const c = this.ctx!;
    const src = c.createBufferSource();
    src.buffer = this.toBuffer(data);
    src.playbackRate.value = rate;
    const g = c.createGain();
    g.gain.value = gain;
    let node: AudioNode = src.connect(g);
    if (pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      node = node.connect(p);
    }
    node.connect(bus);
    src.start(c.currentTime + at);
  }

  private get typing() { return this.prefs.typing; }

  strike(pan: number, force = 1) {
    if (!this.typing) return;
    this.lastTouch = performance.now();
    this.play("strike", { gain: (0.62 + Math.random() * 0.26) * force, pan: pan * 0.35, rate: 0.95 + Math.random() * 0.1 });
  }
  space() { if (this.typing) this.play("space", { gain: 0.72 + Math.random() * 0.14, rate: 0.96 + Math.random() * 0.08 }); }
  back() { if (this.typing) this.play("back", { gain: 0.8, pan: 0.2, rate: 0.96 + Math.random() * 0.08 }); }
  ratchet(at = 0, gain = 0.8) { if (this.typing) this.play("ratchet", { at, gain, pan: -0.25, rate: 0.95 + Math.random() * 0.1 }); }
  bell() { if (this.typing && this.prefs.bell) this.play("bell", { gain: 0.75, pan: 0.15 }); }
  shift(down: boolean) { if (this.typing) this.play(down ? "shiftDown" : "shiftUp", { gain: 0.8 }); }
  /** `run` seconds of travel, so the stop lands when the carriage does. */
  carriage(run: number) {
    if (!this.typing || !this.ctx || this.ctx.state !== "running") return;
    const bank = this.banks.return;
    if (!bank || bank.length < 3) return;
    const lens = [0.14, 0.26, 0.4];
    const i = lens.reduce((b, l, k) => (Math.abs(l - run) < Math.abs(lens[b] - run) ? k : b), 0);
    this.fire(bank[i], { gain: 0.86, pan: 0.1, rate: Math.max(0.8, Math.min(1.25, lens[i] / run)) });
  }
  feed() { if (this.typing) this.play("feed", { gain: 0.8, pan: 0.2 }); }
  pull() { if (this.typing) this.play("pull", { gain: 0.8 }); }
  lamp(on: boolean) { this.play(on ? "lampOn" : "lampOff", { gain: 0.7, pan: 0.45 }); }
  thunder(delay: number, force: number) { this.play("thunder", { at: delay, gain: force * this.level("sRain"), bus: this.world, rate: 0.85 + Math.random() * 0.3 }); }

  private level(k: keyof EnvParams) { return ENVIRONMENTS[this.env].params[k] as number; }

  // ————— beds —————

  setEnvironment(id: EnvId) {
    this.env = id;
    if (!this.ctx) return;
    const p = ENVIRONMENTS[id].params;
    this.bed("rain", p.sRain * 0.66, () => S.rainBed(5));
    this.bed("wind", p.sWind * 0.75, () => [S.noiseBed(61, 13, 120, 520), S.noiseBed(62, 13, 120, 520)]);
    this.bed("crickets", p.sCrickets * 0.55, () => S.cricketBed());
    this.bed("town", p.sTown * 0.5, () => [S.noiseBed(71, 12, 40, 190), S.noiseBed(72, 12, 40, 190)]);
  }

  private bed(name: string, level: number, make: () => Stereo) {
    let g = this.beds.get(name);
    if (!g) {
      if (level === 0) return;
      g = this.ctx!.createGain();
      g.gain.value = 0;
      this.beds.set(name, g);
      g.connect(this.world);
      const gain = g;
      // rendering a bed takes a moment: do it after the click has been answered
      setTimeout(() => {
        const data = this.stereo.get(name) ?? make();
        this.stereo.set(name, data);
        const c = this.ctx!;
        const src = c.createBufferSource();
        src.buffer = this.toBuffer(data);
        src.loop = true;
        if (name === "wind") {
          const f = c.createBiquadFilter();
          f.type = "bandpass"; f.frequency.value = 330; f.Q.value = 0.8;
          for (const [hz, amt] of [[0.071, 130], [0.173, 60]] as const) {
            const l = c.createOscillator(), a = c.createGain();
            l.frequency.value = hz; a.gain.value = amt; l.connect(a).connect(f.frequency); l.start();
          }
          src.connect(f).connect(gain);
        } else src.connect(gain);
        src.start(0, Math.random() * 4);
      }, 60);
    }
    this.ease(g.gain, level, 1.1);
  }

  private later(ms: number, f: () => void) { this.timers.push(setTimeout(f, ms)); if (this.timers.length > 40) this.timers.splice(0, 20); }

  private scheduleSettle() {
    this.later(14000 + Math.random() * 22000, () => {
      if (this.typing && performance.now() - this.lastTouch > 9000) this.play("settle", { pan: Math.random() - 0.5, rate: 0.8 + Math.random() * 0.5 });
      this.scheduleSettle();
    });
  }
  private scheduleTick(n = 0) {
    this.later(1000 - (Date.now() % 1000), () => {
      const data = this.banks.tick?.[n % 2];
      if (data && this.ctx?.state === "running") this.fire(data, { pan: 0.55, gain: 0.8, bus: this.world });
      this.scheduleTick(n + 1);
    });
  }
  private scheduleBird() {
    this.later(1800 + Math.random() * 6500, () => {
      const l = this.level("sBirds");
      if (l > 0 && Math.random() < 0.35 + l * 0.6) this.play("bird", { gain: l * (0.12 + Math.random() * 0.22), pan: Math.random() * 1.6 - 0.8, rate: 0.9 + Math.random() * 0.25, bus: this.world });
      this.scheduleBird();
    });
  }
}

export const audio = new AudioDesk();
