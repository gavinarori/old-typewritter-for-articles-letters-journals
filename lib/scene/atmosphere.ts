import * as THREE from "three";
import { audio } from "../audio/AudioDesk";
import { blendParams, cloneParams, ENVIRONMENTS, type EnvParams } from "../environments";
import { useDesk } from "../store";

/** Black-body colour in linear light, near enough for a tungsten bulb. */
export function kelvin(k: number, out: THREE.Color): THREE.Color {
  const t = k / 100;
  const r = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332;
  const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.1 * (t - 60) ** -0.0755;
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  const c = (v: number) => Math.min(255, Math.max(0, v)) / 255;
  return out.setRGB(c(r), c(g), c(b), THREE.SRGBColorSpace);
}

/** Where the light is right now. Eased every frame toward where it should be. */
class Atmosphere {
  readonly p: EnvParams = cloneParams(ENVIRONMENTS.rain.params);
  /** 0–1.1, filament included. */
  lamp = 0;
  readonly lampColor = new THREE.Color();
  private warmth = 0.78;
  /** Lightning, 0–1. */
  flash = 0;
  private flashes: { at: number; v: number }[] = [];
  private nextStorm = 9;
  /** The eye opening in a dark room. */
  adapt = 1.4;
  time = 0;
  /** Rises whenever the light has changed enough to matter to reflections. */
  drift = 1;
  settled = false;

  step(dtRaw: number) {
    const dt = Math.min(dtRaw, 0.1);
    this.time += dt;
    const d = useDesk.getState();
    const target = ENVIRONMENTS[d.env].params;
    const moved = blendParams(this.p, target, 1 - Math.exp(-dt * 1.15));

    // a filament takes a moment to come up and a little longer to die
    const want = d.lamp.on && d.mode !== "threshold" ? 0.06 + d.lamp.brightness * 0.94 : 0;
    const before = this.lamp;
    this.lamp += (want - this.lamp) * (1 - Math.exp(-dt * (want > this.lamp ? 9 : 6)));
    if (this.lamp < 0.002 && !want) this.lamp = 0;
    this.warmth += (d.lamp.warmth - this.warmth) * (1 - Math.exp(-dt * 8));
    // dimming a bulb reddens it
    kelvin(4400 - this.warmth * 2150 - (1 - this.lamp) * 260, this.lampColor);

    // storms: two or three uneven flickers, then the sound arrives late
    if (d.env === "rain" && d.lightning && d.mode !== "threshold") {
      if (this.time > this.nextStorm) {
        const far = Math.random();
        const v = 0.35 + (1 - far) * 0.65;
        this.flashes = [{ at: this.time, v }, { at: this.time + 0.09 + Math.random() * 0.06, v: v * 0.55 }, { at: this.time + 0.26 + Math.random() * 0.2, v: v * (0.4 + Math.random() * 0.6) }];
        audio.thunder(1.3 + far * 3.4, 0.35 + (1 - far) * 0.55);
        this.nextStorm = this.time + 22 + Math.random() * 40;
      }
    } else this.nextStorm = Math.max(this.nextStorm, this.time + 8);
    this.flash *= Math.exp(-dt * 11);
    while (this.flashes.length && this.flashes[0].at <= this.time) this.flash = Math.max(this.flash, this.flashes.shift()!.v);

    const light = this.lamp * 1.1 + this.p.glow * 0.5 + this.p.fill;
    const adapt = 1 + 0.75 * Math.exp(-light * 2.6);
    this.adapt += (adapt - this.adapt) * (1 - Math.exp(-dt * 1.6));

    this.settled = moved < 0.002 && Math.abs(this.lamp - before) < 0.0004;
    this.drift += moved > 0.004 || Math.abs(this.lamp - before) > 0.002 ? 1 : 0;
  }

  /** Jump straight to the selected weather, for the first frame. */
  snap() {
    const d = useDesk.getState();
    blendParams(this.p, ENVIRONMENTS[d.env].params, 1);
    this.drift++;
  }
}

export const air = new Atmosphere();
