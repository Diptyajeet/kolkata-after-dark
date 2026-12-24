/** One table drives light, fog, sky, windows and sound together. Hours are Kolkata local time. */
export type RGB = readonly [number, number, number];
export type DayState = {
  skyTop: RGB; skyLow: RGB; glow: RGB; fog: RGB; ambient: RGB;
  /** 0..1 */ lamps: number; windows: number; mist: number; rain: number; stars: number; birds: number; traffic: number;
};

const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  const lin = (c: number) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return [lin((n >> 16) & 255), lin((n >> 8) & 255), lin(n & 255)];
};

type Key = { hour: number; state: DayState };
export const DAY_KEYS: readonly Key[] = [
  { hour: 0, state: { skyTop: hex("#04141b"), skyLow: hex("#16383d"), glow: hex("#5a4122"), fog: hex("#123036"), ambient: hex("#2b5058"), lamps: 1, windows: 0.35, mist: 0.75, rain: 0.8, stars: 0.15, birds: 0, traffic: 0.2 } },
  { hour: 3.5, state: { skyTop: hex("#05161f"), skyLow: hex("#173a42"), glow: hex("#4b3a24"), fog: hex("#15343b"), ambient: hex("#2c515a"), lamps: 0.95, windows: 0.15, mist: 0.8, rain: 0.45, stars: 0.3, birds: 0, traffic: 0.08 } },
  { hour: 5.1, state: { skyTop: hex("#1d3d4c"), skyLow: hex("#5f7678"), glow: hex("#b67a55"), fog: hex("#486365"), ambient: hex("#557276"), lamps: 0.62, windows: 0.2, mist: 0.62, rain: 0.12, stars: 0.05, birds: 0.9, traffic: 0.2 } },
  { hour: 7, state: { skyTop: hex("#5d8490"), skyLow: hex("#c7bfa6"), glow: hex("#e0b684"), fog: hex("#9aa99f"), ambient: hex("#9db1ac"), lamps: 0.12, windows: 0.05, mist: 0.6, rain: 0.05, stars: 0, birds: 0.7, traffic: 0.6 } },
  { hour: 12, state: { skyTop: hex("#6f969d"), skyLow: hex("#bcc5b9"), glow: hex("#cfc7ab"), fog: hex("#a3b2ab"), ambient: hex("#b4c1ba"), lamps: 0.06, windows: 0, mist: 0.35, rain: 0.25, stars: 0, birds: 0.3, traffic: 1 } },
  { hour: 16.5, state: { skyTop: hex("#4c7480"), skyLow: hex("#c9b48e"), glow: hex("#dfa566"), fog: hex("#8d9a8c"), ambient: hex("#94a49b"), lamps: 0.15, windows: 0.1, mist: 0.4, rain: 0.35, stars: 0, birds: 0.5, traffic: 0.9 } },
  { hour: 18, state: { skyTop: hex("#123442"), skyLow: hex("#7c6a55"), glow: hex("#cf7f45"), fog: hex("#3b5352"), ambient: hex("#456468"), lamps: 0.75, windows: 0.6, mist: 0.6, rain: 0.5, stars: 0, birds: 0.35, traffic: 0.9 } },
  { hour: 19.5, state: { skyTop: hex("#061b24"), skyLow: hex("#1d4549"), glow: hex("#7a5128"), fog: hex("#163a3f"), ambient: hex("#30585f"), lamps: 1, windows: 1, mist: 0.6, rain: 0.85, stars: 0.05, birds: 0, traffic: 0.7 } },
  { hour: 22, state: { skyTop: hex("#041720"), skyLow: hex("#183d42"), glow: hex("#674623"), fog: hex("#133338"), ambient: hex("#2d535a"), lamps: 1, windows: 0.7, mist: 0.65, rain: 1, stars: 0.05, birds: 0, traffic: 0.45 } },
];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRGB = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export const wrapHour = (h: number) => ((h % 24) + 24) % 24;

export function sampleDay(hour: number): DayState {
  const h = wrapHour(hour);
  let i = DAY_KEYS.length - 1;
  while (i > 0 && DAY_KEYS[i]!.hour > h) i--;
  const a = DAY_KEYS[i]!;
  const next = DAY_KEYS[(i + 1) % DAY_KEYS.length]!;
  const span = wrapHour(next.hour - a.hour) || 24;
  const x = wrapHour(h - a.hour) / span;
  const t = x * x * (3 - 2 * x);
  const A = a.state, B = next.state;
  return {
    skyTop: mixRGB(A.skyTop, B.skyTop, t), skyLow: mixRGB(A.skyLow, B.skyLow, t), glow: mixRGB(A.glow, B.glow, t),
    fog: mixRGB(A.fog, B.fog, t), ambient: mixRGB(A.ambient, B.ambient, t),
    lamps: mix(A.lamps, B.lamps, t), windows: mix(A.windows, B.windows, t), mist: mix(A.mist, B.mist, t),
    rain: mix(A.rain, B.rain, t), stars: mix(A.stars, B.stars, t), birds: mix(A.birds, B.birds, t), traffic: mix(A.traffic, B.traffic, t),
  };
}

/** The scroll journey runs from dusk to first light. */
export const JOURNEY_START = 18.4;
export const JOURNEY_END = 29.1;
export const journeyHour = (progress: number) => wrapHour(mix(JOURNEY_START, JOURNEY_END, Math.min(1, Math.max(0, progress))));

/** Kolkata is UTC+5:30 all year. */
export const kolkataHour = (now: Date) => wrapHour(now.getUTCHours() + now.getUTCMinutes() / 60 + 5.5);
