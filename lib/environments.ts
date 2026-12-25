/**
 * An environment is nothing but numbers. The window shader, the lights, the
 * tone curve and the soundscape all read the same record, so changing the
 * weather is a matter of easing one set of numbers into another.
 */
export const ENV_IDS = ["rain", "night", "day", "morning", "cloud", "snow"] as const;
export type EnvId = (typeof ENV_IDS)[number];

type RGB = [number, number, number];
const hex = (h: string): RGB => {
  // sRGB hex to linear, because every consumer works in linear light
  const f = (i: number) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [f(1), f(3), f(5)];
};

export interface EnvParams {
  skyTop: RGB; skyLow: RGB; cloudTint: RGB; far: RGB; near: RGB; haze: RGB; tree: RGB;
  /** sky brightness multiplier */ sky: number;
  cloud: number; fog: number; panes: number; street: number; stars: number;
  leaves: number; rain: number; snow: number; settled: number; frost: number; wet: number;
  sun: number; moon: number; /** disc position in view space */ discX: number; discY: number;
  /** directional light through the window */
  beam: number; beamColor: RGB; beamX: number; beamY: number;
  /** soft light from the window itself */ glow: number; glowColor: RGB;
  /** room fill, sky and floor halves */ fill: number; fillSky: RGB; fillFloor: RGB;
  exposure: number; curtain: number; dust: number;
  // sound beds, 0–1
  sRain: number; sWind: number; sBirds: number; sCrickets: number; sTown: number;
}

export interface Environment { id: EnvId; name: string; line: string; params: EnvParams }

export const ENVIRONMENTS: Record<EnvId, Environment> = {
  rain: {
    id: "rain", name: "Rain", line: "Steady since supper. Thunder a long way off.",
    params: {
      skyTop: hex("#2a3c4c"), skyLow: hex("#64798a"), cloudTint: hex("#6f8494"), far: hex("#2f424f"), near: hex("#141e26"), haze: hex("#51697a"), tree: hex("#10191f"),
      sky: 0.8, cloud: 0.85, fog: 0.55, panes: 1.5, street: 0.9, stars: 0, leaves: 0.15, rain: 1, snow: 0, settled: 0, frost: 0, wet: 1,
      sun: 0, moon: 0, discX: 0.3, discY: 0.8, beam: 0.35, beamColor: hex("#8fb0c8"), beamX: -0.35, beamY: 0.62,
      glow: 0.9, glowColor: hex("#7d9bb0"), fill: 0.2, fillSky: hex("#7f98a8"), fillFloor: hex("#2b1d13"),
      exposure: 1.0, curtain: 0.55, dust: 0.25, sRain: 1, sWind: 0.25, sBirds: 0, sCrickets: 0, sTown: 0,
    },
  },
  night: {
    id: "night", name: "Night", line: "Clear, with a moon over the rooftops.",
    params: {
      skyTop: hex("#050b1c"), skyLow: hex("#1c3357"), cloudTint: hex("#2a4063"), far: hex("#0d1a30"), near: hex("#060b15"), haze: hex("#1b3050"), tree: hex("#04070d"),
      sky: 1.0, cloud: 0.3, fog: 0.25, panes: 1.9, street: 1.1, stars: 1, leaves: 0.35, rain: 0, snow: 0, settled: 0, frost: 0, wet: 0,
      sun: 0, moon: 1, discX: 0.33, discY: 0.74, beam: 0.5, beamColor: hex("#a3b6dc"), beamX: 0.42, beamY: 0.72,
      glow: 0.7, glowColor: hex("#4d6ea8"), fill: 0.13, fillSky: hex("#5f7cab"), fillFloor: hex("#20160f"),
      exposure: 1.0, curtain: 0.4, dust: 0.3, sRain: 0, sWind: 0.12, sBirds: 0, sCrickets: 1, sTown: 0.25,
    },
  },
  day: {
    id: "day", name: "Daylight", line: "Late forenoon. The window is open a hand's width.",
    params: {
      skyTop: hex("#5a93c4"), skyLow: hex("#b9d3dd"), cloudTint: hex("#ffffff"), far: hex("#8aa3a6"), near: hex("#8c6a55"), haze: hex("#c4d8dc"), tree: hex("#41602e"),
      sky: 1.02, cloud: 0.42, fog: 0.3, panes: 0.0, street: 0, stars: 0, leaves: 1, rain: 0, snow: 0, settled: 0, frost: 0, wet: 0,
      sun: 1, moon: 0, discX: -0.2, discY: 1.25, beam: 5.2, beamColor: hex("#ffe6bd"), beamX: -0.62, beamY: 0.85,
      glow: 2.1, glowColor: hex("#dde8ee"), fill: 1.2, fillSky: hex("#efe9dc"), fillFloor: hex("#8a6442"),
      exposure: 0.86, curtain: 1, dust: 1, sRain: 0, sWind: 0.18, sBirds: 1, sCrickets: 0, sTown: 0.3,
    },
  },
  morning: {
    id: "morning", name: "Early morning", line: "Mist in the street, one bird awake.",
    params: {
      skyTop: hex("#7f97b0"), skyLow: hex("#f2bd8c"), cloudTint: hex("#f6dcc2"), far: hex("#b39a93"), near: hex("#4e4548"), haze: hex("#e6c2a4"), tree: hex("#3b3630"),
      sky: 0.82, cloud: 0.42, fog: 0.95, panes: 0.35, street: 0.25, stars: 0, leaves: 0.7, rain: 0, snow: 0, settled: 0, frost: 0.12, wet: 0,
      sun: 0.42, moon: 0, discX: 0.42, discY: 0.45, beam: 2.7, beamColor: hex("#ffc58a"), beamX: 0.62, beamY: 0.5,
      glow: 1.4, glowColor: hex("#eccbb0"), fill: 0.6, fillSky: hex("#dcc8ba"), fillFloor: hex("#5f4430"),
      exposure: 0.98, curtain: 0.6, dust: 0.9, sRain: 0, sWind: 0.1, sBirds: 0.45, sCrickets: 0, sTown: 0.1,
    },
  },
  cloud: {
    id: "cloud", name: "Overcast", line: "A flat grey afternoon with nowhere to be.",
    params: {
      skyTop: hex("#8d979c"), skyLow: hex("#c6cbca"), cloudTint: hex("#dadcd8"), far: hex("#8c9797"), near: hex("#5b5754"), haze: hex("#b3baba"), tree: hex("#3c4636"),
      sky: 0.85, cloud: 1, fog: 0.6, panes: 0.25, street: 0, stars: 0, leaves: 0.85, rain: 0, snow: 0, settled: 0, frost: 0, wet: 0.12,
      sun: 0, moon: 0, discX: 0, discY: 1.3, beam: 0.7, beamColor: hex("#dfe6ea"), beamX: -0.2, beamY: 1,
      glow: 1.7, glowColor: hex("#d3dbdd"), fill: 0.8, fillSky: hex("#d6dbdb"), fillFloor: hex("#5b4432"),
      exposure: 0.95, curtain: 0.8, dust: 0.5, sRain: 0, sWind: 0.55, sBirds: 0.2, sCrickets: 0, sTown: 0.35,
    },
  },
  snow: {
    id: "snow", name: "Snow", line: "The street has gone quiet under it.",
    params: {
      skyTop: hex("#252c44"), skyLow: hex("#7d7f98"), cloudTint: hex("#8f90a6"), far: hex("#4b5069"), near: hex("#23273a"), haze: hex("#6c6f88"), tree: hex("#1a1c28"),
      sky: 0.6, cloud: 0.8, fog: 0.6, panes: 1.6, street: 1, stars: 0, leaves: 0, rain: 0, snow: 1, settled: 1, frost: 1, wet: 0,
      sun: 0, moon: 0, discX: 0, discY: 1.2, beam: 0.55, beamColor: hex("#aab6dc"), beamX: -0.25, beamY: 0.7,
      glow: 1.25, glowColor: hex("#9aa3c6"), fill: 0.26, fillSky: hex("#97a0c0"), fillFloor: hex("#2b1e16"),
      exposure: 1.0, curtain: 0.2, dust: 0.2, sRain: 0, sWind: 0.8, sBirds: 0, sCrickets: 0, sTown: 0,
    },
  },
};

export type { RGB };

/** Ease `into` toward `to` in place. Arrays and numbers share one path. */
export function blendParams(into: EnvParams, to: EnvParams, k: number): number {
  let delta = 0;
  const a = into as unknown as Record<string, number | number[]>;
  const b = to as unknown as Record<string, number | number[]>;
  for (const key in b) {
    const v = a[key];
    const w = b[key];
    if (typeof w === "number") {
      const d = w - (v as number);
      delta = Math.max(delta, Math.abs(d));
      a[key] = (v as number) + d * k;
    } else {
      for (let i = 0; i < 3; i++) {
        const d = w[i] - (v as number[])[i];
        delta = Math.max(delta, Math.abs(d));
        (v as number[])[i] += d * k;
      }
    }
  }
  return delta;
}

export const cloneParams = (p: EnvParams): EnvParams => structuredClone(p);
