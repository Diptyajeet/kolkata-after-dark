import { DISTRICT_ORIGIN, GROUND } from "@kad/shared";
import type { District } from "./district";
import { BONE, CLOTH, figure, INK, PLASTER, roofs, STONE_DARK, tree, WINDOW, WOOD, WOOD_DARK } from "./kit";
import { AMBER, FESTIVE, Paper, rgb, rng, WARM, type Lamp, type V3 } from "./paper";

const { x: X, z: Z } = DISTRICT_ORIGIN.kumartuli;
const CLAY = rgb("#a08a70"), CLAY_DARK = rgb("#6f5c49"), STRAW = rgb("#c9a45c"), BAMBOO = rgb("#a8854c"), RED = rgb("#a8281e"), GOLD = rgb("#d99a32"), PINK = rgb("#c4576b"), TEAL = rgb("#1f5f63");

/** An unfinished clay figure on its bamboo stand: a body and raised arms, no face yet. */
function clayFigure(p: Paper, x: number, z: number, s: number, straw: boolean, arms: number) {
  const c = straw ? STRAW : CLAY;
  p.strut([x, 0, z - 0.12], [x, 2.05 * s, z - 0.12], 0.07, BAMBOO); p.box(x, 0, z, 0.9 * s, 0.14, 0.6 * s, WOOD_DARK);
  p.lathe(x, 0.14, z, [[0.36 * s, 0], [0.26 * s, 0.45 * s], [0.2 * s, 0.8 * s], [0.29 * s, 1.12 * s], [0.25 * s, 1.32 * s], [0.08 * s, 1.42 * s]], 9, c, { cell: 0.4 });
  if (!straw) p.lathe(x, 0.14 + 1.4 * s, z, [[0.06 * s, 0], [0.15 * s, 0.1 * s], [0.16 * s, 0.24 * s], [0.05 * s, 0.38 * s]], 9, c);
  for (let i = 0; i < arms; i++) for (const m of [-1, 1]) { const a = -0.35 + i * 0.5, e: V3 = [x + m * Math.cos(a) * 0.62 * s, 1.36 * s + Math.sin(a) * 0.62 * s, z + 0.12]; p.strut([x + m * 0.2 * s, 1.38 * s, z], e, 0.09 * s, c); p.strut(e, [e[0] + m * 0.1 * s, e[1] + 0.32 * s, z + 0.2], 0.075 * s, c); }
}

/** A workshop, open to the lane. Local +z faces the lane. */
function workshop(p: Paper, z: number, side: 1 | -1, i: number, lamps: Lamp[], r: () => number) {
  p.at(X + side * 7.6, GROUND, Z + z, side > 0 ? -Math.PI / 2 : Math.PI / 2);
  const W = 5.1, wall = [CLAY_DARK, rgb("#7d5a44"), rgb("#6a6a58")][i % 3]!, bricks = r() > 0.5;
  p.box(0, 0, -3.1, W, 3.9, 0.15, wall, { cell: 0.9 }); for (const s of [-1, 1]) p.box(s * (W / 2 - 0.08), 0, -0.6, 0.16, 3.6, 5, wall, { cell: 0.9 }); p.box(0, 0.01, -0.5, W, 0.06, 5, rgb("#57483a"), { cell: 1 });
  // Tin and tarpaulin roof on bamboo. Its front edge carries the lanterns.
  const tin = [rgb("#5f6f6b"), rgb("#2f5a72"), rgb("#7a4a3a")][Math.floor(r() * 3)]!;
  for (let k = 0; k < 12; k++) { const a = -W / 2 - 0.1 + (k * (W + 0.2)) / 12, b = a + (W + 0.2) / 12, t = k % 2 ? 0.05 : 0, c: V3 = k % 2 ? tin : [tin[0] * 0.78, tin[1] * 0.78, tin[2] * 0.78];
    p.quad([a, 3.12 + t, 3.35], [b, 3.12 + t, 3.35], [b, 4.3 + t, -3.2], [a, 4.3 + t, -3.2], c, { cell: 1.6 }); p.quad([a, 4.27, -3.2], [b, 4.27, -3.2], [b, 3.09, 3.35], [a, 3.09, 3.35], c, { cell: 1.6 }); }
  for (const x of [-W / 2 + 0.1, 0.35, W / 2 - 0.1]) p.strut([x, 0, 2.6], [x, 3.25, 2.6], 0.1, BAMBOO); p.strut([-W / 2, 3.1, 3.2], [W / 2, 3.1, 3.2], 0.09, BAMBOO);
  // Upper floor behind, sometimes awake
  if (r() > 0.3) { const h = 2.6 + r() * 3, c = PLASTER[Math.floor(r() * 6)]!; p.box(0, 4, -5.4, W, h, 4.4, c, { cell: 1.8 }); for (const x of [-1.2, 1.2]) p.box(x, 4.8, -3.16, 0.9, 1.4, 0.06, WINDOW[Math.floor(r() * 4)]!, { glow: 0.95, phase: 0.2 + r() * 0.9 }); }
  const n = 3 + Math.floor(r() * 2);
  for (let k = 0; k < n; k++) clayFigure(p, -W / 2 + 0.75 + (k * (W - 1.5)) / (n - 1), -1.6 + (k % 2) * 1.1, 0.95 + r() * 0.5, r() > 0.62, 1 + Math.floor(r() * 4));
  // Shelves of heads and hands waiting for their figures
  p.box(0, 2.35, -2.8, W - 0.5, 0.06, 0.4, WOOD); for (let k = 0; k < 9; k++) p.lathe(-W / 2 + 0.55 + k * 0.5, 2.41, -2.8, [[0.05, 0], [0.13, 0.09], [0.14, 0.2], [0.04, 0.33]], 7, k % 3 ? CLAY : BONE);
  if (bricks) for (let k = 0; k < 4; k++) p.lathe(-W / 2 + 0.55 + k * 0.42, 0, 2.2, [[0.17, 0], [0.24, 0.2], [0.15, 0.4], [0.2, 0.46]], 8, rgb("#9a5236")); else { p.box(W / 2 - 0.8, 0, 2.1, 1.1, 0.35, 0.8, CLAY_DARK, { cell: 0.5 }); p.lathe(W / 2 - 0.8, 0.35, 2.1, [[0.5, 0], [0.35, 0.22], [0.05, 0.34]], 7, CLAY); }
  if (i % 4 !== 3) { p.strut([-0.3, 3.7, 0.2], [-0.3, 2.95, 0.2], 0.03, INK); p.lathe(-0.3, 2.75, 0.2, [[0.05, 0], [0.13, 0.09], [0.05, 0.22]], 8, WARM, { glow: 5 }); const d = side * 7.6 - side * 0.2; lamps.push({ p: [X + d, GROUND + 2.6, Z + z], color: WARM, power: 2.3, radius: 2.3 }); }
}

/** A flat arch: a band between two radii, standing on straight legs. Alternating colours read as cut paper. */
function arch(p: Paper, R0: number, R1: number, foot: number, z: number, n: number, colors: V3[], o: { glow?: number } = {}) {
  const at = (R: number, i: number): V3 => { const a = Math.PI - (i / n) * Math.PI; return [Math.cos(a) * R, foot + Math.sin(a) * R * 0.957, z]; };
  for (let i = 0; i < n; i++) p.quad(at(R0, i), at(R0, i + 1), at(R1, i + 1), at(R1, i), colors[i % colors.length]!, { cell: 1.4, ...o });
  for (const s of [-1, 1]) { const a = Math.min(s * R0, s * R1), b = Math.max(s * R0, s * R1); for (let k = 0; k < 4; k++) p.quad([a, (k * foot) / 4, z], [b, (k * foot) / 4, z], [b, ((k + 1) * foot) / 4, z], [a, ((k + 1) * foot) / 4, z], colors[k % colors.length]!, { cell: 1.4, ...o }); }
}
function pandal(p: Paper, lamps: Lamp[]) {
  p.at(X, GROUND, Z - 37.8);
  // Seven arches, one behind another, each smaller and warmer, like a paper theatre.
  const sets: [number, number, V3[]][] = [[10.6, 13.4, [RED, rgb("#8e2018")]], [9.7, 10.7, [GOLD, BONE]], [8.7, 9.9, [TEAL, rgb("#174a4e")]], [7.7, 8.9, [RED, GOLD]], [6.7, 7.9, [BONE, PINK]], [5.7, 6.9, [rgb("#8e2018"), RED]], [4.8, 5.9, [GOLD, rgb("#e6bf6a")]]];
  sets.forEach(([a, b, c], k) => { const z = -k * 1.5; arch(p, a, b, 4, z, 40 - k * 4, c); if (k < 6) { const n = 26 - k * 2; for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI; p.box(Math.cos(t) * (a + 0.16), 3.92 + Math.sin(t) * (a + 0.16) * 0.957, z + 0.1, 0.13, 0.13, 0.1, k % 2 ? WARM : AMBER, { glow: 3.4 }); } }
    lamps.push({ p: [X - 5.4 + k * 0.4, GROUND + 5, Z - 38.6 - k * 1.5], color: WARM, power: 1.5, radius: 3 }, { p: [X + 5.4 - k * 0.4, GROUND + 5, Z - 38.6 - k * 1.5], color: WARM, power: 1.5, radius: 3 }, { p: [X, GROUND + 12.4 - k, Z - 38.6 - k * 1.5], color: WARM, power: 1.4, radius: 3 }); });
  // Lotus petals along the outer edge
  for (let i = 0; i < 31; i++) { const a = (i / 30) * Math.PI, c = Math.cos(a), s = Math.sin(a), R = 13.4, w = 0.62, x = c * R, y = 4 + s * R * 0.957, tx = -s * w, ty = c * w; p.quad([x + tx, y + ty, 0.02], [x - tx, y - ty, 0.02], [x + c * 0.8 - tx * 0.7, y + s * 0.8 - ty * 0.7, 0.02], [x + c * 0.8 + tx * 0.7, y + s * 0.8 + ty * 0.7, 0.02].slice() as V3, i % 2 ? GOLD : BONE, { cell: 2 }); p.quad([x + c * 0.8 + tx * 0.7, y + s * 0.8 + ty * 0.7, 0.02], [x + c * 0.8 - tx * 0.7, y + s * 0.8 - ty * 0.7, 0.02], [x + c * 1.7, y + s * 1.7, 0.02], [x + c * 1.7, y + s * 1.7, 0.02], i % 2 ? GOLD : BONE); }
  // Inside: a painted half-circle and its rays. No figure is shown, only the light where one will stand.
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI, b = ((i + 1) / 36) * Math.PI; p.quad([Math.cos(b) * 1.5, 2.6 + Math.sin(b) * 1.5, -10.6], [Math.cos(a) * 1.5, 2.6 + Math.sin(a) * 1.5, -10.6], [Math.cos(a) * 5, 2.6 + Math.sin(a) * 6, -10.6], [Math.cos(b) * 5, 2.6 + Math.sin(b) * 6, -10.6], i % 2 ? rgb("#f0a63c") : rgb("#c93a22"), { glow: 0.75, cell: 1 }); p.quad([0, 2.6, -10.5], [Math.cos(a) * 1.7, 2.6 + Math.sin(a) * 1.7, -10.5], [Math.cos(b) * 1.7, 2.6 + Math.sin(b) * 1.7, -10.5], [0, 2.6, -10.5], rgb("#ffd894"), { glow: 1.5 }); }
  p.box(0, 0, -10.8, 11, 9, 0.1, rgb("#5a1a16"), { cell: 2 }); p.box(0, 0, -9.6, 8.4, 0.9, 2, RED, { cell: 1 }); p.box(0, 0.9, -9.7, 7, 0.8, 1.6, GOLD, { cell: 1 }); p.box(0, 1.7, -9.9, 5.4, 0.7, 1.1, BONE, { cell: 1 });
  p.box(0, 0.01, -4.8, 21, 0.05, 11, rgb("#6d1f1a"), { cell: 1.6 });
  lamps.push({ p: [X, GROUND + 4.6, Z - 45], color: WARM, power: 5, radius: 6 }, { p: [X, GROUND + 5, Z - 33], color: rgb("#ff8a4a"), power: 3.2, radius: 8 }, { p: [X, GROUND + 6, Z - 15], color: WARM, power: 1.7, radius: 7 });
  // Side towers with stacked roofs, and cloth between
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) { const w = 4.4 - k * 0.8, y = [0, 8, 12.2, 15.2][k]!, h = [8, 4.2, 3, 2][k]!; p.box(s * 15.8, y, -1.6, w, h, w * 0.8, k % 2 ? TEAL : RED, { cell: 1.6 }); p.lathe(s * 15.8, y + h - 0.2, -1.6, [[w * 0.78, 0], [w * 0.5, 0.75], [w * 0.36, 0.95]], 4, GOLD, { cell: 1.6 }); for (let q = -1; q <= 1; q++) p.box(s * 15.8 + q * w * 0.27, y + h * 0.3, -1.6 + w * 0.4 + 0.05, w * 0.15, h * 0.45, 0.06, q ? AMBER : WARM, { glow: 1.5 }); }
    p.lathe(s * 15.8, 17.6, -1.6, [[0.7, 0], [0.9, 0.5], [0.3, 1.1], [0.36, 1.4], [0.03, 2.4]], 10, GOLD);
    lamps.push({ p: [X + s * 15, GROUND + 5, Z - 34.5], color: FESTIVE, power: 1.6, radius: 4 });
  }
}

/** White rice-paste drawing on the courtyard floor, made of thin ribbons. */
function alpona(p: Paper) {
  p.at(X, GROUND + 0.035, Z - 19); const W: V3 = rgb("#efe6d2");
  const line = (pts: [number, number][], w: number, c = W) => { for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!, l = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / l) * w * 0.5, nz = ((bx - ax) / l) * w * 0.5; p.quad([ax + nx, 0, az + nz], [bx + nx, 0, bz + nz], [bx - nx, 0, bz - nz], [ax - nx, 0, az - nz], c, { glow: 0.07 }); } };
  const polar = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r * 0.8], ring = (r: number, w: number, wave = 0, k = 0) => line(Array.from({ length: 121 }, (_, i) => { const a = (i / 120) * Math.PI * 2; return polar(r + Math.sin(a * k) * wave, a); }), w);
  ring(1, 0.12); ring(2.9, 0.09); ring(3.3, 0.2); ring(5.8, 0.1, 0.32, 24); ring(6.6, 0.16); ring(8.2, 0.08); ring(8.6, 0.24);
  const petal = (r0: number, r1: number, a: number, half: number, w: number) => { for (const s of [-1, 1]) line(Array.from({ length: 11 }, (_, i) => { const u = i / 10; return polar(r0 + (r1 - r0) * u, a + s * half * Math.sin(u * Math.PI) * (1 - u * 0.35)); }), w); };
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; petal(1.05, 2.85, a, 0.27, 0.09); petal(3.45, 5.5, a + 0.13, 0.17, 0.1); petal(3.45, 4.7, a + 0.13, 0.08, 0.07); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; line(Array.from({ length: 13 }, (_, k) => { const t = (k / 12) * 4.6, q = 0.52 * (1 - k / 17), c = polar(7.4, a); return [c[0] + Math.cos(t + a) * q, c[1] + Math.sin(t + a) * q * 0.85]; }), 0.08); }
  // A path of small footprints and leaves from the lane to the arch
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const z = 9.2 + i * 1.5; line([[s * 0.42 + 0.02, z + 0.3], [s * 0.42, z], [s * 0.38, z - 0.26]], 0.2); line([[s * 1.5, z + 0.6], [s * 1.15, z + 0.2], [s * 1.5, z - 0.3]], 0.07); }
  for (let i = 0; i < 22; i++) { const x = -10.5 + i; line(Array.from({ length: 9 }, (_, k): [number, number] => [x + (k / 8), -15.4 - Math.sin((k / 8) * Math.PI) * 0.6]), 0.09); }
}

export function buildKumartuli(): District {
  const lamps: Lamp[] = [], near = new Paper(), wet = new Paper(), far = new Paper(), r = rng(71);
  wet.at(X, GROUND, Z); wet.quad([-4.4, 0, 72], [4.4, 0, 72], [4.4, 0, -4], [-4.4, 0, -4], rgb("#5f5648"), { cell: 1.2 }); wet.quad([-24, 0, -4], [24, 0, -4], [24, 0, -38], [-24, 0, -38], rgb("#6a4438"), { cell: 1.6 });
  for (let i = 0; i < 12; i++) for (const s of [-1, 1] as const) workshop(near, 51 - i * 5.1, s, i * 2 + (s > 0 ? 1 : 0), lamps, r);
  // Strings of lights across the lane, with paper flags, where the lane lanterns hang
  near.at(X, GROUND, Z);
  for (let j = 0; j < 12; j++) { const z = 50 - j * 4.4; near.wire([-4.6, 6.6, z], [4.6, 6.6, z], 1.3, 0.035, INK, 12); for (const s of [-1, 1]) near.strut([s * 4.6, 0, z], [s * 4.6, 6.7, z], 0.1, BAMBOO);
    for (let k = 0; k < 14; k++) { const u = (k + 0.5) / 14, x = -4.6 + u * 9.2, y = 6.6 - Math.sin(u * Math.PI) * 1.3, c = [RED, GOLD, TEAL, BONE, PINK][(k + j) % 5]!; near.quad([x - 0.17, y, z], [x, y - 0.46, z], [x, y - 0.46, z], [x + 0.17, y, z], c); near.quad([x + 0.17, y, z], [x, y - 0.46, z], [x, y - 0.46, z], [x - 0.17, y, z], c); if (k % 2) near.box(x - 0.33, y - 0.12, z, 0.1, 0.12, 0.1, [AMBER, WARM, FESTIVE][(k + j) % 3]!, { glow: 3.2 }); }
    if (j % 2 === 0) lamps.push({ p: [X, GROUND + 5.1, Z + z], color: j % 4 ? AMBER : rgb("#ff6a3a"), power: 1.3, radius: 3 }); }
  // Courtyard: houses on three sides, string lights to the arch
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = -8 - i * 8.6, h = 7 + r() * 5, c = PLASTER[(i + (s > 0 ? 2 : 0)) % 6]!; near.at(X + s * 27, GROUND, Z + z, -s * Math.PI / 2); near.box(0, 0, 0, 8.3, h, 6, c, { cell: 1.9 }); near.box(0, h, 0, 8.8, 0.4, 6.6, STONE_DARK, { cell: 3 }); for (let f = 0; f < Math.floor(h / 3.3); f++) { near.box(0, f * 3.3 + 3, 3.5, 8, 0.15, 1.1, STONE_DARK); for (let b = 0; b < 3; b++) { near.box(-2.6 + b * 2.6, f * 3.3 + 0.6, 3.03, 1.3, 2.1, 0.08, INK); near.box(-2.6 + b * 2.6, f * 3.3 + 0.7, 3.09, 1.05, 1.9, 0.05, WINDOW[(b + f) % 4]!, { glow: 0.95, phase: 0.2 + r() * 0.9, shade: 0.5 }); } } }
  near.at(X, GROUND, Z); for (let k = 0; k < 7; k++) { const x = -21 + k * 7; near.wire([x * 0.28, 7.2, -4.5], [x, 11.5 - Math.abs(k - 3) * 0.8, -37], 2.4, 0.03, INK, 16); for (let i = 1; i < 16; i++) { const u = i / 16, y = 7.2 + (4.3 - Math.abs(k - 3) * 0.8) * u - Math.sin(u * Math.PI) * 2.4; near.box(x * 0.28 + (x - x * 0.28) * u, y - 0.14, -4.5 - 32.5 * u, 0.12, 0.14, 0.12, i % 3 ? WARM : FESTIVE, { glow: 3.2 }); } }
  pandal(near, lamps); alpona(near);
  // Small clay lamps where the courtyard lanterns stand
  near.at(X, GROUND, Z - 19); for (let i = 0; i < 48; i += 3) { const a = (i / 48) * Math.PI * 2; near.lathe(Math.cos(a) * 14, 0, Math.sin(a) * 11.2, [[0.08, 0], [0.2, 0.09], [0.16, 0.12]], 8, rgb("#a4532f")); near.lathe(Math.cos(a) * 14, 0.12, Math.sin(a) * 11.2, [[0.05, 0], [0.06, 0.07], [0.005, 0.22]], 5, WARM, { glow: 5 }); }
  tree(near, X - 19, Z - 9, 0.95, r); tree(near, X + 20, Z - 12, 0.85, r);
  const wear = ["#b3322a", "#e3d3ae", "#c98a2e", "#56777a", "#8d3a4a"].map(rgb);
  for (const [x, z, c, sit, u] of [[-2.9, 27, 1, 0, 0], [-3.1, 32.5, 3, 1, 0], [-1.9, 21, 0, 0, 1], [2.4, 12, 1, 0, 0], [-7.4, -13, 0, 0, 0], [-6.3, -13.6, 1, 0, 0], [6.6, -28.5, 2, 0, 0], [7.8, -29, 0, 0, 0], [10.6, -26.8, 4, 0, 0], [-10.2, -29.6, 3, 0, 0], [-3.6, -33.6, 1, 0, 0], [3.1, -34.2, 0, 0, 0]] as const) figure(near, X + x, GROUND, Z + z, 0, wear[c]!, !!sit, !!u);
  // A hand cart with straw
  near.at(X + 2.5, GROUND, Z + 17.5, 0.15); near.box(0, 0.6, 0, 1.4, 0.1, 2.6, WOOD); for (const s of [-1, 1]) near.lathe(s * 0.75, 0.42, 0, [[0.42, -0.04], [0.42, 0.04]], 12, WOOD_DARK); near.box(0, 0.7, -0.1, 1.2, 0.8, 1.9, STRAW, { cell: 0.4 }); near.box(0.05, 1.5, -0.1, 0.8, 0.35, 1.5, STRAW, { cell: 0.4 }); near.strut([0, 1.88, -1], [0, 1.88, 0.8], 0.07, CLOTH);
  far.at(0, 0, 0).quad([X - 150, GROUND - 0.1, Z + 130], [X + 120, GROUND - 0.1, Z + 130], [X + 120, GROUND - 0.1, Z - 150], [X - 150, GROUND - 0.1, Z - 150], rgb("#26322f"), { cell: 40 });
  roofs(far, X - 145, X + 112, Z - 142, Z + 122, rng(97), (x, z) => !(Math.abs(x - X) < 37 && z < Z + 4 && z > Z - 62) && !(Math.abs(x - X) < 18 && z > Z - 6 && z < Z + 60) && !(Math.abs(x - X) < 7 && z > Z));
  return { id: "kumartuli", lamps, parts: [{ geometry: near.build(lamps), kind: "paper" }, { geometry: wet.build(lamps), kind: "wet" }, { geometry: far.build([]), kind: "paper" }],
    mist: [[X, GROUND, Z - 52, 110, 20, 0.6], [X, GROUND, Z - 90, 220, 26, 0.7], [X, GROUND, Z - 2, 30, 5, 0.25]] };
}
