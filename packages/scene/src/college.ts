import { ANCHORS, DISTRICT_ORIGIN, GROUND } from "@kad/shared";
import type { District } from "./district";
import { BONE, CLOTH, figure, INK, lampPost, PLASTER, roofs, STONE, STONE_DARK, tree, WINDOW, WOOD, WOOD_DARK } from "./kit";
import { AMBER, Paper, rgb, rng, WARM, type Lamp, type V3 } from "./paper";

const { x: X, z: Z } = DISTRICT_ORIGIN["college-street"];
const SPINES: V3[] = ["#b5482f", "#d9a441", "#3f6f73", "#7c2f3a", "#d8c9a0", "#506b45", "#2f4a63", "#c77b4a", "#8b8f86", "#e0cfa8"].map(rgb);
const TARPS: [V3, V3][] = [[CLOTH, BONE], [rgb("#2f6a6a"), BONE], [rgb("#b8812f"), rgb("#7c4a24")], [rgb("#35506e"), BONE], [rgb("#6e2f3c"), rgb("#c9a25a")]];

/** One old town house. The slabs sit where the balcony lanterns hang: 2.6, 6.1 and 9.6 above the street. */
function house(p: Paper, x: number, side: 1 | -1, w: number, floors: number, color: V3, r: () => number) {
  p.at(x, GROUND, Z + side * 16.2, side > 0 ? Math.PI : 0);
  const h = 2.6 + floors * 3.5, f = 4.5, bays = Math.max(2, Math.floor(w / 2.7)), green = r() > 0.5 ? rgb("#3f6158") : rgb("#6b4a34");
  p.box(0, 0, 0, w, h, 9, color, { cell: 2.6 }); p.box(0, h, 0, w + 0.8, 0.4, 9.8, STONE); p.box(0, h + 0.4, 4.6, w, 0.8, 0.25, color);
  if (r() > 0.5) p.lathe(0, h + 1.2, 4.6, [[1.5, 0], [1.35, 0.5], [0.8, 0.95], [0.05, 1.15]], 10, color);
  for (let k = 0; k < floors; k++) {
    const y = 2.6 + k * 3.5;
    p.box(0, y, f + 0.7, w - 0.3, 0.18, 1.45, STONE_DARK, { cell: 2.6 }); p.box(0, y + 1.05, f + 1.32, w - 0.3, 0.08, 0.08, INK);
    for (let b = 0; b <= bays * 3; b++) p.box(-w / 2 + 0.25 + (b * (w - 0.5)) / (bays * 3), y + 0.18, f + 1.32, 0.05, 0.9, 0.05, INK);
    for (let b = 0; b < bays; b++) {
      const bx = -w / 2 + (b + 0.5) * (w / bays); p.box(bx, y + 0.2, f + 0.03, 1.4, 2.6, 0.1, INK);
      p.box(bx, y + 0.3, f + 0.09, 1.12, 2.3, 0.06, WINDOW[Math.floor(r() * 4)]!, { glow: 0.95, phase: 0.2 + r() * 0.95, shade: 0.6 });
      for (const s of [-1, 1]) if (r() > 0.3) { p.box(bx + s * 0.86, y + 0.2, f + 0.22, 0.56, 2.45, 0.08, green); for (let q = 0; q < 5; q++) p.box(bx + s * 0.86, y + 0.45 + q * 0.42, f + 0.28, 0.46, 0.06, 0.03, INK); }
      p.lathe(bx + w / bays / 2 - 0.05, y + 0.18, f + 1.2, [[0.13, 0], [0.09, 0.3], [0.08, 2.9], [0.16, 3.3]], 6, BONE);
    }
    if (r() > 0.55) { const cx = (r() - 0.5) * (w - 3), c = SPINES[Math.floor(r() * 10)]!; p.box(cx, y + 0.25, f + 1.4, 1.1, 1.3, 0.04, c, { cell: 0.8 }); p.box(cx + 1.3, y + 0.55, f + 1.4, 0.8, 1, 0.04, BONE, { cell: 0.8 }); }
  }
}

function pile(p: Paper, x: number, y: number, z: number, n: number, r: () => number) {
  let h = y; for (let i = 0; i < n; i++) { const t = 0.07 + r() * 0.09; p.box(x + (r() - 0.5) * 0.09, h, z + (r() - 0.5) * 0.07, 0.42 + r() * 0.14, t, 0.32 + r() * 0.08, SPINES[Math.floor(r() * 10)]!); h += t; }
}
/** Bookstall in local space: x along the street, +z toward the road. */
function stall(p: Paper, x: number, side: 1 | -1, i: number, lamps: Lamp[], r: () => number) {
  p.at(x, GROUND, Z + side * 9, side > 0 ? Math.PI : 0);
  const W = 2.75, open = r() > 0.16, [a, b] = TARPS[Math.floor(r() * TARPS.length)]!;
  p.box(0, 0, -1.25, W, 2.7, 0.1, rgb("#3c5a50"), { cell: 0.9 }); for (const s of [-1, 1]) p.box(s * (W / 2 - 0.04), 0, -0.45, 0.07, 2.7, 1.6, rgb("#35504a"), { cell: 0.9 });
  // The awning's front edge is where the lanterns hang.
  for (let k = 0; k < 6; k++) { const x0 = -W / 2 + (k * W) / 6, x1 = x0 + W / 6, c = k % 2 ? a : b;
    p.quad([x0, 2.8, 1.65], [x1, 2.8, 1.65], [x1, 3.35, -1.2], [x0, 3.35, -1.2], c, { cell: 1 }); p.quad([x0, 3.33, -1.2], [x1, 3.33, -1.2], [x1, 2.78, 1.65], [x0, 2.78, 1.65], c, { cell: 1 });
    p.quad([x0, 2.52, 1.66], [x1, 2.52, 1.66], [x1, 2.8, 1.66], [x0, 2.8, 1.66], c); }
  if (!open) { p.box(0, 0, 0.35, W - 0.1, 2.5, 0.08, rgb("#4a6a60"), { cell: 0.7 }); for (let q = 0; q < 11; q++) p.box(0, 0.15 + q * 0.22, 0.41, W - 0.2, 0.04, 0.03, INK); return; }
  for (let s = 0; s < 4; s++) { const y = 0.75 + s * 0.5; p.box(0, y - 0.05, -0.98, W - 0.15, 0.05, 0.42, WOOD_DARK);
    for (let u = -W / 2 + 0.14; u < W / 2 - 0.16; ) { const t = 0.07 + r() * 0.08; if (r() > 0.07) p.box(u + t / 2, y, -0.95 + r() * 0.05, t * 0.92, 0.29 + r() * 0.13, 0.3, SPINES[Math.floor(r() * 10)]!); u += t; } }
  p.box(0, 0, 0.55, W - 0.12, 0.72, 1.15, WOOD, { cell: 0.8 }); p.box(0, 0.72, 0.55, W, 0.06, 1.25, WOOD_DARK, { cell: 0.8 });
  for (let k = 0; k < 5; k++) pile(p, -1.08 + k * 0.54, 0.78, 0.3 + (k % 2) * 0.42, 2 + Math.floor(r() * 6), r);
  if (r() > 0.45) pile(p, -0.7 + r() * 1.4, 0, 1.5, 4 + Math.floor(r() * 6), r);
  p.strut([0.3, 3.1, -0.1], [0.3, 2.62, -0.1], 0.03, INK); p.lathe(0.3, 2.42, -0.1, [[0.04, 0], [0.11, 0.08], [0.05, 0.2]], 8, WARM, { glow: 5 });
  if (i % 2 === 0) lamps.push({ p: [x, GROUND + 2.35, Z + side * 8.7], color: WARM, power: 3, radius: 2.7 });
}

/** Two linked cars with no number or company name. The roof edge carries the tram's lanterns. */
function tram(p: Paper, lamps: Lamp[]) {
  const z = -0.3, RED = rgb("#8c2f27"), CREAM = rgb("#dcc791"), ROOF = rgb("#56645c");
  for (const [cx, L] of [[10.7, 6.7], [18, 6.9]] as const) {
    p.at(X + cx, GROUND, Z + z);
    p.box(0, 0.28, 0, L - 1.2, 0.36, 1.7, INK); for (const wx of [-L / 3, L / 3]) { p.box(wx, 0.04, 0, 0.62, 0.5, 1.34, INK); p.box(wx, 0.2, 0, 1.5, 0.2, 1.9, INK); }
    p.box(0, 0.62, 0, L, 1.02, 2.3, RED, { cell: 0.7 }); p.box(0, 1.64, 0, L + 0.04, 0.12, 2.36, CREAM); p.box(0, 2.82, 0, L, 0.6, 2.3, CREAM, { cell: 0.7 });
    p.box(0, 1.76, 0, L - 0.14, 1.06, 2.12, WARM, { glow: 1.25, cell: 0.9, shade: 0.45 });
    const n = 7; for (let i = 0; i <= n; i++) for (const s of [-1, 1]) p.box(-L / 2 + 0.08 + (i * (L - 0.16)) / n, 1.76, s * 1.09, 0.13, 1.06, 0.1, CREAM);
    for (const s of [-1, 1]) { p.box(s * (L / 2 - 0.02), 1.76, 0, 0.1, 1.06, 0.14, CREAM); p.box(s * (L / 2 - 0.02), 1.76, 1, 0.1, 1.06, 0.2, CREAM); p.box(s * (L / 2 - 0.02), 1.76, -1, 0.1, 1.06, 0.2, CREAM); p.box(s * (L / 2 + 0.05), 0.4, 0, 0.12, 0.3, 1.9, INK); }
    // Passengers, as shapes against the light
    for (let i = 0; i < n; i++) if ((i * 7 + Math.round(cx)) % 3) for (const s of [1, -1]) { p.lathe(-L / 2 + 0.5 + (i * (L - 0.9)) / n, 1.72, s * 1.02, [[0.22, 0], [0.24, 0.26], [0.09, 0.42]], 6, INK); p.lathe(-L / 2 + 0.5 + (i * (L - 0.9)) / n, 2.12, s * 1.02, [[0.05, 0], [0.13, 0.07], [0.13, 0.18], [0.06, 0.26]], 6, INK); }
    p.quad([-L / 2 - 0.15, 3.42, 1.4], [L / 2 + 0.15, 3.42, 1.4], [L / 2 - 0.1, 3.95, 0.5], [-L / 2 + 0.1, 3.95, 0.5], ROOF, { cell: 1 }); p.quad([L / 2 + 0.15, 3.42, -1.4], [-L / 2 - 0.15, 3.42, -1.4], [-L / 2 + 0.1, 3.95, -0.5], [L / 2 - 0.1, 3.95, -0.5], ROOF, { cell: 1 });
    p.quad([-L / 2 + 0.1, 3.95, 0.5], [L / 2 - 0.1, 3.95, 0.5], [L / 2 - 0.1, 3.95, -0.5], [-L / 2 + 0.1, 3.95, -0.5], ROOF); p.box(0, 3.36, 0, L + 0.3, 0.07, 2.8, CREAM); for (const s of [-1, 1]) p.quad([s * (L / 2 + 0.15), 3.42, s * 1.4], [s * (L / 2 + 0.15), 3.42, -s * 1.4], [s * (L / 2 - 0.1), 3.95, -s * 0.5], [s * (L / 2 - 0.1), 3.95, s * 0.5], ROOF);
    lamps.push({ p: [X + cx - 1.6, GROUND + 2.2, Z + 1.7], color: WARM, power: 1.7, radius: 2.6 }, { p: [X + cx + 1.6, GROUND + 2.2, Z + 1.7], color: WARM, power: 1.7, radius: 2.6 }, { p: [X + cx, GROUND + 2.2, Z - 2.3], color: WARM, power: 1.5, radius: 2.4 });
  }
  p.at(X, GROUND, Z + z); p.strut([14, 0.5, 0], [14.8, 0.5, 0], 0.2, INK);
  p.lathe(7.28, 1.05, 0, [[0.05, -0.17], [0.19, -0.1], [0.19, 0.1], [0.05, 0.17]], 10, WARM, { glow: 6 }); p.box(7.32, 2.9, 0, 0.06, 0.36, 1.5, AMBER, { glow: 1.7 });
  lamps.push({ p: [X + 6.2, GROUND + 1.1, Z + z], color: WARM, power: 2.4, radius: 3.4 });
  p.strut([17, 3.95, 0], [19.6, 7.15, 0], 0.07, INK); p.box(17, 3.95, 0, 0.9, 0.24, 0.6, INK);
  // The rail that the tram's lanterns hang from
  p.strut([7.7, 4.02, 1.35], [21.3, 4.02, 1.35], 0.05, INK); for (let i = 0; i < 6; i++) p.strut([7.9 + i * 2.6, 3.7, 1.1], [7.9 + i * 2.6, 4.02, 1.35], 0.05, INK);
}

export function buildCollege(): District {
  const lamps: Lamp[] = [], near = new Paper(), books = new Paper(), wet = new Paper(), far = new Paper(), r = rng(23);
  // Road with kerbs, then pavement
  wet.at(X, GROUND, Z); wet.quad([-78, 0, 7], [78, 0, 7], [78, 0, -7], [-78, 0, -7], rgb("#4d5754"), { cell: 2 });
  for (const s of [-1, 1] as const) { near.at(X, GROUND, Z); near.box(0, -0.2, s * 7.1, 156, 0.34, 0.3, STONE, { cell: 3 }); wet.at(X, GROUND, Z); wet.quad([-78, 0.13, s * 9.6 + 2.45], [78, 0.13, s * 9.6 + 2.45], [78, 0.13, s * 9.6 - 2.45], [-78, 0.13, s * 9.6 - 2.45], rgb("#7b7a6c"), { cell: 2 }); }
  for (const z of [-3.4 - 0.55, -3.4 + 0.55, -0.3 - 0.55, -0.3 + 0.55]) near.at(X, GROUND, Z).box(0, 0.005, z, 156, 0.025, 0.09, rgb("#b9c2bd"), { cell: 3 });
  for (const s of [-1, 1] as const) for (let x = -66, i = 0; x < 66; i++) { const w = 8 + r() * 5.5; house(near, X + x + w / 2, s, w, 2 + Math.floor(r() * 2.6), PLASTER[(i * 2 + (s > 0 ? 1 : 0)) % 6]!, r); x += w + 0.25; }
  // One stall stands under each hanging point.
  for (let i = 0; i < 40; i++) for (const s of [-1, 1] as const) stall(books, X - 56 + i * 2.85, s, i, lamps, r);
  tram(near, lamps);
  // Span wires cross where the wire lanterns hang; the running wires go along the tracks.
  near.at(X, GROUND, Z);
  for (let k = 0; k < 20; k++) { const x = -54 + k * 5.6; near.wire([x - 4.4, 8.3, -11.5], [x + 4.4, 8.3, 11.5], 0.75, 0.035, INK, 10); }
  for (const z of [-3.4, -0.3]) for (let k = 0; k < 24; k++) near.strut([-66 + k * 5.6, 7.2, z], [-60.4 + k * 5.6, 7.2, z], 0.03, INK);
  for (const a of ANCHORS) if (a.spot === "wires") { const row = Math.round((a.z - Z) / 3.4); near.at(0, 0, 0).strut([a.x, a.y, a.z], [a.x, GROUND + 7.62 + Math.abs(row) * 0.1, a.z], 0.025, INK); }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1] as const) { if ((i + (s > 0 ? 0 : 1)) % 2) continue; lampPost(near, lamps, X - 58 + i * 14, Z + s * 6.8, 1, s * Math.PI / 2); }
  tree(near, X + 34, Z + 9.6, 0.92, r); tree(near, X - 21, Z - 10, 0.8, r);
  // Readers, and one person with an umbrella who has nowhere to be
  const cloth = ["#d9d2bd", "#a04a36", "#56777a", "#c7bfa4", "#8d3a4a", "#7d8a5c"].map(rgb);
  for (const [x, z, t, u] of [[-41, 6.4, 0, 0], [-39.7, 6.1, 1, 0], [-33, -6.2, 2, 1], [-27, 6.3, 3, 0], [-14, -5.9, 4, 0], [-3.5, 6.2, 5, 0], [12.5, 5.9, 0, 0], [5.2, -5.6, 1, 0], [25.5, 2.6, 2, 1], [31, -5.8, 3, 0], [44, 5.7, 4, 1]] as const) figure(near, X + x, GROUND, Z + z, 0, cloth[t]!, false, !!u);
  // A rickshaw at rest
  near.at(X - 15, GROUND, Z + 5.2, 0.35); for (const s of [-1, 1]) near.lathe(0, 0.55, s * 0.62, [[0.55, -0.03], [0.55, 0.03]], 14, WOOD); near.box(0, 0.85, 0, 1, 0.5, 1, rgb("#8c2f27")); near.box(-0.5, 1.3, 0, 0.12, 0.8, 1, rgb("#8c2f27")); for (const s of [-1, 1]) near.strut([0.4, 0.95, s * 0.4], [2.7, 0.25, s * 0.35], 0.06, WOOD);
  for (let k = 0; k < 5; k++) { const a = 0.5 + k * 0.45, b = a + 0.45; near.quad([-0.1 + Math.cos(b) * 0.85, 1.55 + Math.sin(b) * 0.8, 0.55], [-0.1 + Math.cos(a) * 0.85, 1.55 + Math.sin(a) * 0.8, 0.55], [-0.1 + Math.cos(a) * 0.85, 1.55 + Math.sin(a) * 0.8, -0.55], [-0.1 + Math.cos(b) * 0.85, 1.55 + Math.sin(b) * 0.8, -0.55], INK); }
  // The street runs on into the haze, and the city lies around it.
  far.at(0, 0, 0).quad([X - 215, GROUND - 0.1, Z + 100], [X + 130, GROUND - 0.1, Z + 100], [X + 130, GROUND - 0.1, Z - 138], [X - 215, GROUND - 0.1, Z - 138], rgb("#26322f"), { cell: 40 });
  roofs(far, X - 208, X + 120, Z - 134, Z + 90, rng(41), (x, z) => !(Math.abs(z - Z) < 27 && Math.abs(x - X) < 76) && !(Math.abs(z - Z) < 9 && Math.abs(x - X) < 130));
  return { id: "college-street", lamps, parts: [{ geometry: near.build(lamps), kind: "paper" }, { geometry: books.build(lamps), kind: "paper" }, { geometry: wet.build(lamps), kind: "wet" }, { geometry: far.build([]), kind: "paper" }],
    mist: [[X + 74, GROUND, Z, 60, 18, 0.8], [X + 48, GROUND, Z, 40, 9, 0.4], [X - 100, GROUND + 4, Z - 40, 190, 16, 0.5]] };
}
