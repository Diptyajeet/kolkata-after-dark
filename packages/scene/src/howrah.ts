import { GROUND } from "@kad/shared";
import { AMBER, FESTIVE, Paper, rgb, rng, WARM, type Lamp, type V3 } from "./paper";
import type { District } from "./district";

const STEEL = rgb("#8fa19d"), STEEL_DARK = rgb("#5d6f6e"), STONE = rgb("#8c8d7c"), STONE_DARK = rgb("#65695d"), WOOD = rgb("#6b4a30"), WOOD_DARK = rgb("#3a291d");
const PLASTER: V3[] = [rgb("#b28a52"), rgb("#9d5a45"), rgb("#7f9186"), rgb("#b7a98a"), rgb("#6d8a8c"), rgb("#a87362")];
const LEAF = rgb("#33503f"), INK = rgb("#1c2424"), CLOTH = rgb("#b43a28"), BONE = rgb("#d6c8a5");
export const WINDOW: V3[] = [rgb("#ffb35c"), rgb("#ffc987"), rgb("#ff9444"), rgb("#ffd9a0")];

/** Height of the top chord. Two towers, long arms, and a shallow middle, as on the real bridge. */
const TOWER_L = -80, TOWER_R = 30, Z = -150, DECK = 12, TOP = 47;
function chord(x: number): number {
  const mid = (TOWER_L + TOWER_R) / 2, half = (TOWER_R - TOWER_L) / 2;
  if (x > TOWER_L && x < TOWER_R) { const u = Math.abs(x - mid) / half; return DECK + 9.5 + (TOP - DECK - 9.5) * Math.pow(u, 2.1); }
  const out = x <= TOWER_L ? TOWER_L - x : x - TOWER_R;
  const u = Math.min(1, out / 52);
  return TOP - (TOP - DECK - 6) * Math.pow(u, 0.82);
}

function bridge(p: Paper, lamps: Lamp[]) {
  p.at(0, 0, Z);
  const from = TOWER_L - 52, to = TOWER_R + 52, step = 5.5, n = Math.round((to - from) / step);
  for (const side of [-1, 1]) {
    const z = side * 5.4;
    for (let i = 0; i < n; i++) {
      const x0 = from + i * step, x1 = x0 + step, t0 = chord(x0), t1 = chord(x1), xm = (x0 + x1) / 2;
      p.strut([x0, t0, z], [x1, t1, z], 0.95, STEEL);
      p.strut([x0, DECK + 1.6, z], [x1, DECK + 1.6, z], 0.8, STEEL);
      p.strut([x0, DECK + 1.6, z], [x0, t0, z], 0.5, STEEL_DARK);
      const h0 = DECK + 1.6, tall = Math.min(t0, t1) - h0;
      if (tall > 13) {
        // K-shaped panels where the truss is deep.
        const y = (h0 + (t0 + t1) / 2) / 2;
        const toTower = (x0 < TOWER_L || (x0 > (TOWER_L + TOWER_R) / 2 && x0 < TOWER_R));
        const a = toTower ? x0 : x1, b = toTower ? x1 : x0;
        p.strut([a, y, z], [b, toTower ? t1 : t0, z], 0.42, STEEL_DARK);
        p.strut([a, y, z], [b, h0, z], 0.42, STEEL_DARK);
      } else p.strut(xm < (TOWER_L + TOWER_R) / 2 ? [x0, t0, z] : [x0, h0, z], xm < (TOWER_L + TOWER_R) / 2 ? [x1, h0, z] : [x1, t1, z], 0.38, STEEL_DARK);
    }
    for (const tx of [TOWER_L, TOWER_R]) {
      p.strut([tx, 2, z], [tx, TOP + 1.2, z], 1.9, STEEL);
      p.box(tx, TOP + 0.6, z, 2.8, 1.5, 2.8, STEEL);
      p.strut([tx, TOP + 2, z], [tx, TOP + 5, z], 0.28, STEEL_DARK);
    }
  }
  for (const tx of [TOWER_L, TOWER_R]) {
    for (let y = DECK + 9; y < TOP; y += 8.5) {
      p.strut([tx, y, -5.4], [tx, y, 5.4], 0.8, STEEL);
      p.strut([tx, y, -5.4], [tx, Math.min(TOP, y + 8.5), 5.4], 0.4, STEEL_DARK);
    }
    p.box(tx, -3, 0, 11, 7.5, 19, STONE, { cell: 4 });
    p.box(tx, 4.5, 0, 8.5, 2.2, 16, STONE_DARK, { cell: 4 });
    lamps.push({ p: [tx + 4, DECK + 8, Z + 9], color: AMBER, power: 2.2, radius: 11 }, { p: [tx - 4, DECK + 22, Z + 11], color: AMBER, power: 1.5, radius: 12 });
  }
  for (let i = 0; i <= n; i += 2) p.strut([from + i * step, chord(from + i * step), -5.4], [from + i * step, chord(from + i * step), 5.4], 0.42, STEEL_DARK);
  p.box((from + to) / 2, DECK - 0.9, 0, to - from + 60, 1.5, 12.5, STEEL_DARK, { cell: 5 });
  // Lamps along the deck
  for (let x = from; x <= to; x += 9) {
    p.strut([x, DECK, 6.2], [x, DECK + 4.6, 6.2], 0.16, STEEL_DARK);
    p.box(x, DECK + 4.5, 6.4, 0.6, 0.34, 0.6, AMBER, { glow: 2.6 });
    lamps.push({ p: [x, DECK + 4.4, Z + 6.6], color: AMBER, power: 0.95, radius: 4.6 });
  }
  // Late buses crossing
  for (const [x, w] of [[-48, 7], [-20, 5], [8, 7.5]] as const) {
    p.box(x, DECK + 0.6, 3.2, w, 2.9, 2.4, rgb("#8d3a2c"));
    p.box(x, DECK + 1.9, 4.45, w - 0.8, 0.95, 0.06, WARM, { glow: 1.8 });
  }
}

function facade(p: Paper, x: number, z: number, w: number, floors: number, color: V3, r: () => number, turn = -Math.PI / 2) {
  p.at(x, GROUND, z, turn);
  const h = floors * 3.5 + 0.9, d = 9;
  p.box(0, 0, 0, w, h, d, color, { cell: 2.4 });
  p.box(0, h, 0, w + 0.7, 0.45, d + 0.7, STONE);
  p.box(0, h + 0.45, d / 2 - 0.1, w, 0.75, 0.25, color);
  const bays = Math.max(2, Math.floor(w / 2.5));
  for (let f = 0; f < floors; f++) {
    const y = f * 3.5 + 0.7;
    if (f > 0) {
      p.box(0, y - 0.55, d / 2 + 0.65, w - 0.5, 0.16, 1.3, STONE_DARK);
      p.box(0, y + 0.42, d / 2 + 1.25, w - 0.5, 0.09, 0.09, INK);
      for (let b = 0; b <= bays * 2; b++) p.box(-w / 2 + 0.3 + (b * (w - 0.6)) / (bays * 2), y - 0.4, d / 2 + 1.25, 0.05, 0.85, 0.05, INK);
    }
    for (let b = 0; b < bays; b++) {
      const bx = -w / 2 + (b + 0.5) * (w / bays), lit = r();
      p.box(bx, y - 0.25, d / 2 + 0.03, 1.25, 2.35, 0.1, INK);
      const c = WINDOW[Math.floor(r() * WINDOW.length)]!;
      p.box(bx, y - 0.1, d / 2 + 0.09, 1.0, 2.1, 0.06, c, { glow: 0.95, phase: 0.18 + lit * 0.95, shade: 0.6 });
      // Louvred shutters
      if (r() > 0.35) p.box(bx - 0.78, y - 0.2, d / 2 + 0.2, 0.5, 2.2, 0.08, rgb("#3f6158"));
      if (r() > 0.35) p.box(bx + 0.78, y - 0.2, d / 2 + 0.2, 0.5, 2.2, 0.08, rgb("#3f6158"));
    }
  }
  if (r() > 0.4) { p.box(w * 0.2, h + 0.4, -1, 1.9, 1.7, 1.9, STEEL_DARK); }
}

function boat(p: Paper, x: number, z: number, turn: number, long: number) {
  p.at(x, 0, z, turn);
  const n = 10, half = long / 2;
  const edge = (i: number): [number, number] => { const u = (i / n) * 2 - 1; return [(1 - Math.pow(Math.abs(u), 2.4)) * 1.15, 0.55 + Math.pow(Math.abs(u), 3) * 1.25]; };
  for (let i = 0; i < n; i++) {
    const z0 = -half + (i / n) * long, z1 = -half + ((i + 1) / n) * long, [w0, h0] = edge(i), [w1, h1] = edge(i + 1);
    p.quad([w0 * 0.55, -0.1, z1], [w0 * 0.55, -0.1, z0], [w0, h0, z0], [w1, h1, z1], WOOD_DARK);
    p.quad([-w0 * 0.55, -0.1, z0], [-w0 * 0.55, -0.1, z1], [-w1, h1, z1], [-w0, h0, z0], WOOD_DARK);
    p.quad([-w0, h0 - 0.12, z0], [-w1, h1 - 0.12, z1], [w1, h1 - 0.12, z1], [w0, h0 - 0.12, z0], WOOD);
  }
  // Woven cover
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI, b = ((k + 1) / 7) * Math.PI, r = 1.12;
    p.quad([Math.cos(a) * r, 0.6 + Math.sin(a) * 1.35, long * 0.2], [Math.cos(a) * r, 0.6 + Math.sin(a) * 1.35, -long * 0.18], [Math.cos(b) * r, 0.6 + Math.sin(b) * 1.35, -long * 0.18], [Math.cos(b) * r, 0.6 + Math.sin(b) * 1.35, long * 0.2], rgb("#80694a"), { cell: 1 });
  }
  p.strut([0.4, 0.9, half * 0.7], [1.9, 3.6, half * 0.95], 0.08, WOOD);
}

function ghat(p: Paper, wet: Paper, lamps: Lamp[]) {
  const r = rng(11);
  // Steps fall toward the river, broken by low piers.
  wet.at(0, 0, 0);
  const stepCount = 16, depth = 0.95, rise = 0.4;
  for (let i = 0; i < stepCount; i++) {
    const x = 54.2 - i * depth, y = GROUND - i * rise;
    wet.quad([x - depth, y - rise, 34], [x, y - rise, 34], [x, y - rise, -100], [x - depth, y - rise, -100], STONE, { cell: 1.7 });
    p.at(0, 0, 0).quad([x, y - rise, -100], [x, y - rise, 34], [x, y, 34], [x, y, -100], STONE_DARK, { cell: 1.9 });
  }
  wet.quad([54.2, GROUND, 60], [84, GROUND, 60], [84, GROUND, -140], [54.2, GROUND, -140], rgb("#77796c"), { cell: 1.9 });
  for (const z of [-16, -36, -68, -99]) {
    p.at(41.6, 0, z); p.box(0, -1, 0, 4.6, 2.2, 1.7, STONE, { cell: 1.2 }); p.box(0, 1.2, 0, 5, 0.2, 2, STONE_DARK, { cell: 1.2 }); p.lathe(-1.7, 1.4, 0, [[0.5, 0], [0.42, 0.7], [0.55, 0.85], [0.3, 1.2], [0.02, 1.45]], 8, STONE);
  }
  // River pavilion
  p.at(48, 0, -45);
  p.lathe(0, -2, 0, [[4.7, 0], [4.7, 5.6], [4.2, 5.7], [4.2, 6]], 8, STONE, { cell: 1.6 });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2, x = Math.cos(a) * 3.5, z = Math.sin(a) * 3.5;
    p.lathe(x, 4, z, [[0.34, 0], [0.24, 0.35], [0.2, 3.4], [0.4, 3.9]], 6, BONE);
  }
  p.lathe(0, 7.8, 0, [[4.5, 0], [4.7, 0.35], [3.9, 0.6], [3.7, 1.2], [3.5, 2.2], [2.7, 3.3], [1.5, 4.1], [0.35, 4.6], [0.2, 5.4], [0.32, 5.7], [0.05, 6.5]], 16, rgb("#a89470"), { cell: 1.4 });
  p.lathe(0, 7.75, 0, [[0.1, 0], [4.5, 0.05]], 16, BONE, { cell: 1.4 });
  lamps.push({ p: [48, 7.1, -45], color: AMBER, power: 1.7, radius: 4 });

  // Tea stall
  p.at(61.2, GROUND, -15.8);
  p.box(0, 0, 0, 4.2, 1.05, 6.6, rgb("#3f6a62"), { cell: 0.8 }); p.box(0, 1.05, 0, 4.5, 0.12, 6.9, WOOD, { cell: 0.8 });
  p.box(1.9, 1, 0, 0.12, 2.6, 6.6, rgb("#7c4634"), { cell: 0.7 });
  for (const [x, z] of [[-2, -3.2], [-2, 3.2], [2, -3.2], [2, 3.2]] as const) p.box(x, 0, z, 0.14, 3.4, 0.14, WOOD_DARK);
  // Striped awning with a scalloped edge
  for (let i = 0; i < 14; i++) {
    const z0 = -3.7 + i * 0.53, c = i % 2 ? BONE : CLOTH;
    p.quad([-3.5, 2.75, z0], [-3.5, 2.75, z0 + 0.53], [2.2, 3.75, z0 + 0.53], [2.2, 3.75, z0], c, { cell: 1 });
    p.quad([2.2, 3.72, z0], [2.2, 3.72, z0 + 0.53], [-3.5, 2.72, z0 + 0.53], [-3.5, 2.72, z0], c, { cell: 1 });
    p.quad([-3.5, 2.4, z0], [-3.5, 2.4, z0 + 0.53], [-3.5, 2.75, z0 + 0.53], [-3.5, 2.75, z0], c);
  }
  for (let i = 0; i < 9; i++) p.lathe(-1.4 + (i % 3) * 0.34, 1.17, -2.4 + Math.floor(i / 3) * 0.4, [[0.07, 0], [0.12, 0.2]], 6, rgb("#b5623c"));
  p.lathe(-0.6, 1.17, 0.9, [[0.3, 0], [0.46, 0.25], [0.4, 0.55], [0.16, 0.7], [0.05, 0.8]], 10, rgb("#a7a69a")); p.strut([-0.95, 1.5, 0.9], [-1.4, 1.8, 0.9], 0.1, rgb("#a7a69a"));
  for (let i = 0; i < 12; i++) p.lathe(1.55, 2.1, -2.8 + i * 0.5, [[0.15, 0], [0.15, 0.36], [0.1, 0.42]], 6, [rgb("#c2713c"), rgb("#6f8d78"), rgb("#c9a95e")][i % 3]!);
  p.box(1.55, 2, 0, 0.5, 0.07, 6.2, WOOD);
  p.box(-0.4, 2.85, 0, 0.16, 0.24, 0.16, WARM, { glow: 5 });
  lamps.push({ p: [60.2, GROUND + 2.75, -15.8], color: WARM, power: 2.6, radius: 3.4 }, { p: [57.6, GROUND + 2, -15.8], color: AMBER, power: 1.5, radius: 3 });
  for (const z of [-3, 0.6]) { p.box(-4.8, 0.45, z, 0.5, 0.09, 2.4, WOOD); p.box(-4.8, 0, z - 0.9, 0.4, 0.45, 0.1, WOOD_DARK); p.box(-4.8, 0, z + 0.9, 0.4, 0.45, 0.1, WOOD_DARK); }

  // Priests' umbrellas on the steps
  for (const [x, y, z, s] of [[53, 4.7, -9, 0.95], [49.2, 3.1, -26, 1.1], [51, 3.9, -56, 1], [49, 3, -78, 1.2]] as const) {
    p.at(x, y, z, 0.3); p.strut([0, 0, 0], [0.2, 2.7 * s, 0], 0.08, WOOD);
    p.lathe(0.2, 2.1 * s, 0, [[1.9 * s, 0], [1.2 * s, 0.42 * s], [0.05, 0.75 * s]], 9, rgb("#a5763f"), { cell: 0.8 });
    p.lathe(0.2, 2.1 * s, 0, [[0.05, 0.7 * s], [1.9 * s, 0]], 9, rgb("#7a5a34"), { cell: 0.8 });
    p.box(0.1, 0, 0.9, 1.7, 0.32, 1.2, WOOD);
  }
  // Lamp posts and the string between them
  for (let i = 0; i < 9; i++) {
    const z = 14 - i * 14;
    p.at(55.4, GROUND, z);
    p.lathe(0, 0, 0, [[0.3, 0], [0.2, 0.5], [0.09, 0.8], [0.08, 4.4]], 6, INK);
    p.strut([0, 4.3, 0], [-1.3, 4.75, 0], 0.09, INK);
    p.lathe(-1.35, 4.4, 0, [[0.34, 0], [0.12, 0.3]], 8, INK); p.box(-1.35, 4.28, 0, 0.3, 0.14, 0.3, AMBER, { glow: 6 });
    lamps.push({ p: [54, GROUND + 4.1, z], color: AMBER, power: 1.35, radius: 3.6 });
    if (i < 8) p.wire([0, 4.35, 0], [0, 4.35, -14], 1.05, 0.035, INK, 14);
  }
  // Houses behind the ghat
  let z = 30;
  for (let i = 0; z > -132; i++) { const w = 9 + r() * 7; facade(p, 86 + r() * 2, z - w / 2, w, 2 + Math.floor(r() * 3), PLASTER[i % PLASTER.length]!, r); z -= w + (r() > 0.75 ? 2.5 : 0.3); }
  // Peepal tree, cut-paper leaves
  for (const [tx, tz, s] of [[70, -34, 1], [73, -88, 1.25], [69, 22, 1.1]] as const) {
    p.at(tx, GROUND, tz);
    p.lathe(0, 0, 0, [[1.5 * s, 0], [0.8 * s, 1.2], [0.62 * s, 4.5 * s]], 7, WOOD_DARK, { cell: 1.5 });
    p.lathe(0, 0, 0, [[2.9, 0], [2.9, 0.7], [0.1, 0.72]], 8, STONE);
    for (let b = 0; b < 7; b++) { const a = b * 0.9, e: V3 = [Math.cos(a) * 4.4 * s, (6.5 + (b % 3)) * s, Math.sin(a) * 4.4 * s]; p.strut([0, 4 * s, 0], e, 0.3, WOOD_DARK); }
    for (let k = 0; k < 230; k++) {
      const a = r() * 6.28, q = Math.pow(r(), 0.6) * 6.4 * s, y = (6.2 + r() * 4.8 * (1 - q / (9 * s))) * s, w = 0.8 + r() * 1.1, x0 = Math.cos(a) * q, z0 = Math.sin(a) * q, t = r() * 6.28, dx = Math.cos(t) * w, dz = Math.sin(t) * w;
      const c: V3 = [LEAF[0] * (0.7 + r() * 0.7), LEAF[1] * (0.7 + r() * 0.7), LEAF[2]];
      p.quad([x0 - dx, y - w * 0.4, z0 - dz], [x0 + dx, y - w * 0.5, z0 + dz], [x0 + dx * 0.4, y + w * 0.7, z0 + dz * 0.4], [x0 - dx * 0.7, y + w * 0.5, z0 - dz * 0.7], c);
      p.quad([x0 - dx * 0.7, y + w * 0.5, z0 - dz * 0.7], [x0 + dx * 0.4, y + w * 0.7, z0 + dz * 0.4], [x0 + dx, y - w * 0.5, z0 + dz], [x0 - dx, y - w * 0.4, z0 - dz], c);
    }
  }
  // People waiting: simple paper figures, faces left blank on purpose
  const person = (x: number, y: number, pz: number, turn: number, c: V3, sit = false, umbrella = false) => {
    p.at(x, y, pz, turn);
    const h = sit ? 0.55 : 1.05;
    p.lathe(0, 0, 0, sit ? [[0.42, 0], [0.4, 0.35], [0.24, 0.55]] : [[0.3, 0], [0.24, 0.6], [0.23, 1.05]], 7, c);
    p.lathe(0, h - 0.05, 0, [[0.24, 0], [0.27, 0.35], [0.1, 0.56], [0.08, 0.62]], 7, [c[0] * 1.2, c[1] * 1.2, c[2] * 1.2]);
    p.lathe(0, h + 0.55, 0, [[0.05, 0], [0.13, 0.08], [0.14, 0.2], [0.04, 0.31]], 7, rgb("#4a3226"));
    if (umbrella) { p.strut([0.2, h + 0.1, 0.1], [0.2, h + 1.15, 0.1], 0.035, INK); p.lathe(0.2, h + 0.85, 0.1, [[0.85, 0], [0.5, 0.2], [0.02, 0.32]], 8, INK); p.lathe(0.2, h + 0.85, 0.1, [[0.02, 0.3], [0.85, 0]], 8, rgb("#2d3a3a")); }
  };
  person(56.9, GROUND, -12.2, 0, rgb("#d9d2bd")); person(56.5, GROUND + 0.5, -18.9, 0, rgb("#a04a36"), true); person(62.6, GROUND, -17, 0, rgb("#c7bfa4"));
  person(47.6, 2.4, -12.6, 0, rgb("#bfae86"), true); person(47.9, 2.4, -14.2, 0, rgb("#8d3a4a"), true); person(52.6, GROUND - 0.8, -29, 0, rgb("#c9b99a"), false, true); person(57.4, GROUND, -40, 0, rgb("#56777a"), false, true);
}

function ferry(p: Paper, lamps: Lamp[]) {
  const [x, z] = [-14, -74];
  p.at(x, 0, z, 0.32);
  p.box(0, -0.3, 0, 21, 1.7, 5.4, rgb("#2c4a4c"), { cell: 2 });
  p.quad([10.5, -0.3, 2.7], [14.5, 0.6, 0], [15.3, 1.9, 0], [10.5, 1.4, 2.7], rgb("#2c4a4c")); p.quad([14.5, 0.6, 0], [10.5, -0.3, -2.7], [10.5, 1.4, -2.7], [15.3, 1.9, 0], rgb("#2c4a4c"));
  p.box(0, 1.4, 0, 21.4, 0.2, 5.8, BONE); p.box(-1, 1.6, 0, 16, 2.3, 4.4, rgb("#c4b695"), { cell: 2 });
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) p.box(-8 + i * 1.75, 2.3, s * 2.24, 1.1, 1, 0.05, WARM, { glow: 1.7 });
  p.box(-1, 3.9, 0, 18.5, 0.2, 5.5, rgb("#8e4a35")); p.box(5, 4.1, 0, 3.4, 2, 3, BONE); p.box(5, 4.9, 1.53, 2.6, 0.8, 0.05, WARM, { glow: 1.5 });
  p.strut([-3, 4.1, 0], [-3, 8.6, 0], 0.13, INK); p.box(-3, 8.5, 0, 0.3, 0.3, 0.3, FESTIVE, { glow: 4 });
  lamps.push({ p: [x - 4, 3.4, z + 4], color: WARM, power: 2, radius: 4 }, { p: [x + 6, 3.4, z + 3], color: WARM, power: 1.8, radius: 4 });
}

/** Low skyline on the far bank, mostly silhouette. */
function farBank(p: Paper) {
  const r = rng(5);
  p.at(0, 0, 0); p.box(-150, -1, -70, 70, 3.2, 460, STONE_DARK, { cell: 30 });
  for (let i = 0; i < 74; i++) {
    const z = 90 - i * 4.6, h = 5 + r() * 13 + (i % 9 === 0 ? 9 : 0), w = 4 + r() * 6, x = -119 - r() * 22;
    p.box(x, 2, z, 8, h, w, PLASTER[i % PLASTER.length]!);
    for (let k = 0; k < h / 3.4; k++) if (r() > 0.45) p.box(x + 4.04, 3.2 + k * 3.1, z - w / 4 + r() * w * 0.5, 0.05, 1.1, 0.9, WINDOW[k % 4]!, { glow: 0.9, phase: 0.2 + r() * 0.9 });
  }
  // Beyond the bridge
  for (let i = 0; i < 52; i++) {
    const x = -125 + i * 5.2, h = 6 + r() * 16;
    p.box(x, 0, -245 - r() * 26, 4 + r() * 5, h, 6, STONE_DARK);
    if (r() > 0.4) p.box(x, 3 + r() * h * 0.6, -238.5, 0.8, 1, 0.05, WINDOW[i % 4]!, { glow: 0.9, phase: 0.2 + r() * 0.8 });
  }
  for (const [x, h] of [[-104, 44], [-66, 31]] as const) p.lathe(x, 0, -255, [[2.1, 0], [1.5, h], [1.8, h + 0.6]], 8, STONE_DARK);
}

export function buildHowrah(): District {
  const lamps: Lamp[] = [];
  const near = new Paper(), wet = new Paper(), far = new Paper(), span = new Paper();
  ghat(near, wet, lamps); bridge(span, lamps); ferry(near, lamps);
  for (let b = 0; b < 6; b++) { boat(near, 34 - (b % 3) * 7.5, -7 - b * 13, 0.12 * (b % 3) - 0.15, 9.5); }
  for (let b = 0; b < 6; b++) lamps.push({ p: [34 - (b % 3) * 7.5, 2.1, -8 - b * 13], color: WARM, power: 0.8, radius: 1.8 });
  farBank(far);
  return {
    id: "howrah", lamps,
    parts: [
      { geometry: near.build(lamps), kind: "paper" }, { geometry: wet.build(lamps), kind: "wet" },
      { geometry: span.build(lamps), kind: "paper", mirror: true }, { geometry: far.build([]), kind: "paper", mirror: true },
    ],
    water: { x: -45, z: -70, w: 200, d: 400 },
    mist: [[-30, 0, -215, 300, 34, 1], [-40, 0, -128, 260, 17, 0.75], [-55, 0, -96, 210, 11, 0.55], [-120, 0, -180, 160, 26, 0.8], [-35, 0, -52, 150, 6, 0.35], [70, 5, -120, 90, 14, 0.5]],
    boatTrack: { x: -30, z: -62, w: 44, d: 44 },
  };
}
