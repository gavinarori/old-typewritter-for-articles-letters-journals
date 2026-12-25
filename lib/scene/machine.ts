import { audio } from "../audio/AudioDesk";
import { barIndex, keyForChar, keyIndex, KEYS, TYPEBARS } from "../engine/keyboard";
import type { EngineEvent, TypingEngine } from "../engine/TypingEngine";
import { baselineOf, PAGE } from "../paper/page";
import { useDesk } from "../store";
import { HALF_TRAVEL, KEY } from "./dims";

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const STRIKE_UP = 0.034;
const STRIKE_DOWN = 0.085;

/**
 * The moving parts. One plain object, stepped once per frame and read by the
 * meshes; React never hears about any of it.
 */
class Machine {
  /** Key depression, 0–1, by index into KEYS. */
  readonly keys = new Float32Array(KEYS.length);
  private readonly held = new Uint8Array(KEYS.length);
  private readonly pulse = new Float32Array(KEYS.length);
  /** Type bar swing: 0 at rest, 1 against the paper. */
  readonly bars = new Float32Array(TYPEBARS);
  private readonly barT = new Float32Array(TYPEBARS).fill(9);

  carriage = 0;
  private carriageV = 0;
  private home: { from: number; t: number; T: number } | null = null;
  col = 0;

  /** Distance from the top edge of the sheet to the type line. */
  feed = -0.8;
  private feedV = 0;
  private feedTo = 0;
  /** Extra roll from the wheel or the knob, eased back to zero when typing. */
  peek = 0;
  peekTo = 0;
  uncurl = 0;
  lift = 0;
  /** What the sheet should actually show this frame. */
  feedOut = -0.8;
  liftOut = 0;
  uncurlOut = 0;
  /** Accumulated platen rotation in radians. */
  roll = 0;

  ribbon = 0;
  spool = 0;
  lever = 0;
  private leverTo = 0;
  basket = 0;
  shiftHeld = false;
  shake = 0;

  /** The page now in the machine, and the one that should be. */
  page = 0;
  private wantPage = 0;
  private wantSheet = "";
  sheet = "";
  /** 0 in the machine, 1 pulled out and in the reader's hand. */
  private away = 0;
  private held_ = false;
  private swap: { phase: "out" | "in"; t: number; from: number } | null = null;

  /** Set when the paper should be redrawn; read by the sheet. */
  commitAt = 0;
  clock = 0;
  moving = true;
  onPage: (() => void) | null = null;

  constructor(private readonly engine: TypingEngine) {
    engine.on((e) => this.hear(e));
  }

  private commit(delay: number) {
    const at = this.clock + delay;
    this.commitAt = this.commitAt ? Math.min(this.commitAt, at) : at;
  }

  private hear(e: EngineEvent) {
    const { pos } = this.engine;
    this.peekTo = 0;
    switch (e.type) {
      case "strike": {
        const k = keyForChar(e.char);
        const b = barIndex(k < 0 ? 20 : k);
        this.barT[b] = 0;
        if (k >= 0 && !this.held[k]) this.pulse[k] = 0.09;
        audio.strike(k >= 0 ? KEYS[k].x / 6 : 0, this.shiftHeld ? 1.06 : 1);
        this.shake = Math.min(this.shake + 0.7, 1.4);
        this.commit(STRIKE_UP);
        break;
      }
      case "space":
        if (!this.held[keyIndex("Space")]) this.pulse[keyIndex("Space")] = 0.1;
        audio.space();
        this.shake = Math.min(this.shake + 0.35, 1.2);
        this.commit(0.02);
        break;
      case "erase":
        if (!this.held[keyIndex("Backspace")]) this.pulse[keyIndex("Backspace")] = 0.1;
        audio.back();
        this.commit(0.015);
        break;
      case "return": {
        const T = this.runTime(e.from.col, e.to.col);
        this.home = { from: this.carriage, t: -0.045, T };
        this.leverTo = 1;
        audio.carriage(T);
        this.commit(0.03);
        break;
      }
      case "bell":
        audio.bell();
        break;
      case "bulk":
        audio.ratchet(); audio.ratchet(0.06); audio.ratchet(0.11, 0.5);
        this.commit(0);
        break;
      case "caret":
        if (pos.row !== this.lastRow) audio.ratchet(0, 0.45);
        this.commit(0);
        break;
      default:
        this.commit(0);
    }
    this.moving = true;
  }
  private lastRow = 0;

  private runTime(from: number, to: number) {
    return 0.1 + (Math.abs(from - to) / PAGE.cols) * 0.3;
  }

  /** Called by the sheet when `commitAt` comes due. */
  settleOn(engine: TypingEngine) {
    this.col = engine.pos.col;
    this.lastRow = engine.pos.row;
    this.feedTo = baselineOf(engine.pos.row, engine.spacing) - 0.055;
    this.wantPage = engine.pos.page;
    this.wantSheet = engine.meta.id;
    if (this.sheet === "") {
      this.page = this.wantPage;
      this.sheet = this.wantSheet;
      this.swap = { phase: "in", t: 0, from: 0 };
      this.onPage?.();
    } else if ((this.wantPage !== this.page || this.wantSheet !== this.sheet) && this.swap?.phase !== "out") {
      this.swap = { phase: "out", t: 0, from: this.feed };
      audio.pull();
    }
  }

  // ————— hands on the machine —————

  press(code: string) {
    const i = keyIndex(code);
    if (i < 0) return;
    this.held[i] = 1;
    this.moving = true;
    if (code.startsWith("Shift")) { if (!this.shiftHeld) audio.shift(true); this.shiftHeld = true; }
  }
  release(code: string) {
    const i = keyIndex(code);
    if (i < 0) return;
    this.held[i] = 0;
    if (code.startsWith("Shift")) { if (this.shiftHeld) audio.shift(false); this.shiftHeld = false; }
  }
  releaseAll() { this.held.fill(0); this.shiftHeld = false; }
  tap(i: number) { this.pulse[i] = 0.1; this.moving = true; }

  /** Turn the platen by hand to look back up the page. */
  turn(inches: number) {
    const notch = 0.15;
    const was = Math.round(this.peekTo / notch);
    this.peekTo = Math.max(-this.feedTo + 0.3, Math.min(PAGE.height - 0.8 - this.feedTo, this.peekTo + inches));
    const now = Math.round(this.peekTo / notch);
    if (now !== was) audio.ratchet(0, 0.5);
    this.moving = true;
  }

  columnX(col: number, travel: number) {
    return (HALF_TRAVEL - (col + 0.5) * PAGE.pitch) * travel;
  }

  step(dtRaw: number) {
    const dt = Math.min(dtRaw, 1 / 20);
    this.clock += dt;
    const travel = useDesk.getState().travel === "full" ? 1 : 0.28;
    let busy = false;

    for (let i = 0; i < this.keys.length; i++) {
      if (this.pulse[i] > 0) this.pulse[i] -= dt;
      const to = this.held[i] || this.pulse[i] > 0 ? 1 : 0;
      const v = this.keys[i];
      if (v !== to) {
        const n = v + (to - v) * (1 - Math.exp(-dt * (to ? 75 : 26)));
        this.keys[i] = Math.abs(n - to) < 0.004 ? to : n;
        busy = true;
      }
    }

    let hit = 0;
    for (let b = 0; b < TYPEBARS; b++) {
      if (this.barT[b] > 1) continue;
      const t = (this.barT[b] += dt);
      const v = t < STRIKE_UP ? (t / STRIKE_UP) ** 2 : Math.max(0, 1 - ((t - STRIKE_UP - 0.008) / STRIKE_DOWN)) ** 1.4;
      this.bars[b] = Math.min(1, Math.max(0, v));
      hit = Math.max(hit, this.bars[b]);
      if (t > STRIKE_UP + STRIKE_DOWN + 0.02) { this.bars[b] = 0; this.barT[b] = 9; }
      busy = true;
    }
    this.ribbon += (Math.min(1, hit * 1.5) - this.ribbon) * (1 - Math.exp(-dt * 60));
    if (hit > 0.5) this.spool += dt * 2.2;

    // carriage: a quick escapement step, or one long run home into the stop
    const x = this.columnX(this.col, travel);
    if (this.home) {
      const h = this.home;
      h.t += dt;
      const u = Math.min(1, Math.max(0, h.t / h.T));
      const prev = this.carriage;
      this.carriage = h.from + (x - h.from) * (u < 1 ? u * u * (1.7 - 0.7 * u) : 1);
      if (u >= 1) {
        this.carriageV = ((this.carriage - prev) / dt) * 0.12;
        this.shake = 1.6;
        this.home = null;
        this.leverTo = 0;
      }
      busy = true;
    } else {
      const w = 78, z = 0.78;
      // stiff spring: take small steps so it behaves the same at any frame rate
      const n = Math.ceil((dt * w) / 0.3), h = dt / n;
      for (let i = 0; i < n; i++) {
        this.carriageV += ((x - this.carriage) * w * w - 2 * z * w * this.carriageV) * h;
        this.carriage += this.carriageV * h;
      }
      if (Math.abs(x - this.carriage) > 0.0005) busy = true;
    }
    this.lever += (this.leverTo - this.lever) * (1 - Math.exp(-dt * (this.leverTo ? 34 : 11)));

    // paper
    const before = this.feed + this.peek;
    if (this.swap) {
      const s = this.swap;
      s.t += dt;
      busy = true;
      if (s.phase === "out") {
        const u = Math.min(1, s.t / 0.46);
        this.feed = s.from + (PAGE.height + 0.6 - s.from) * ease(Math.min(1, u * 1.15));
        this.uncurl = Math.min(1, u * 1.5);
        this.lift = Math.max(0, u - 0.3) ** 2 * 34;
        if (u >= 1) {
          this.page = this.wantPage;
          this.sheet = this.wantSheet;
          this.lift = this.uncurl = 0;
          this.feed = -0.7;
          this.swap = { phase: "in", t: 0, from: -0.7 };
          this.onPage?.();
          audio.feed();
        }
      } else {
        const u = Math.min(1, s.t / 0.72);
        this.feed = -0.7 + (this.feedTo + 0.7) * ease(u);
        this.feedV = 0;
        if (u >= 1) this.swap = null;
      }
    } else {
      const k = 1 - Math.exp(-dt * 30);
      if (Math.abs(this.feedTo - this.feed) > 0.0005) busy = true;
      this.feed += (this.feedTo - this.feed) * k;
    }
    // finishing a page pulls the sheet clear of the rollers; coming back feeds it in again
    const reading = useDesk.getState().mode === "read";
    if (reading !== this.held_) {
      this.held_ = reading;
      if (reading) audio.pull(); else audio.feed();
    }
    if (this.away !== (reading ? 1 : 0)) {
      this.away = reading ? Math.min(1, this.away + dt / 0.6) : Math.max(0, this.away - dt / 0.8);
      busy = true;
    }
    this.peek += (this.peekTo - this.peek) * (1 - Math.exp(-dt * 16));
    if (Math.abs(this.peekTo - this.peek) > 0.001) busy = true;
    this.roll += (this.feed + this.peek - before) / 0.8;
    const e = ease(this.away);
    this.feedOut = this.feed + this.peek + (PAGE.height + 0.6 - this.feed - this.peek) * Math.min(1, e * 1.3);
    this.liftOut = this.lift + Math.max(0, e - 0.25) ** 2 * 30;
    this.uncurlOut = Math.max(this.uncurl, Math.min(1, e * 1.6));

    this.basket += ((this.shiftHeld ? 1 : 0) - this.basket) * (1 - Math.exp(-dt * 40));
    this.shake *= Math.exp(-dt * 24);
    this.moving = busy || this.lever > 0.01 || this.shake > 0.02;
  }
}

export type { Machine };
let instance: Machine | null = null;
export function getMachine(engine: TypingEngine): Machine {
  return (instance ??= new Machine(engine));
}
export const KEY_TRAVEL = KEY.travel;
