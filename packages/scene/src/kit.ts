import { GROUND } from "@kad/shared";
import { AMBER, Paper, rgb, type Lamp, type V3 } from "./paper";
/** Pieces that more than one district uses. */
export const STEEL = rgb("#8fa19d"), STEEL_DARK = rgb("#5d6f6e"), STONE = rgb("#8c8d7c"), STONE_DARK = rgb("#65695d"), WOOD = rgb("#6b4a30"), WOOD_DARK = rgb("#3a291d");
export const PLASTER: V3[] = [rgb("#b28a52"), rgb("#9d5a45"), rgb("#7f9186"), rgb("#b7a98a"), rgb("#6d8a8c"), rgb("#a87362")];
export const LEAF = rgb("#33503f"), INK = rgb("#1c2424"), CLOTH = rgb("#b43a28"), BONE = rgb("#d6c8a5");
export const WINDOW: V3[] = [rgb("#ffb35c"), rgb("#ffc987"), rgb("#ff9444"), rgb("#ffd9a0")];

/** A paper figure. The face is left blank on purpose: nobody here is a real person. */
export function figure(p: Paper, x: number, y: number, pz: number, turn: number, c: V3, sit = false, umbrella = false) {
  p.at(x, y, pz, turn);
  const h = sit ? 0.55 : 1.05;
  p.lathe(0, 0, 0, sit ? [[0.42, 0], [0.4, 0.35], [0.24, 0.55]] : [[0.3, 0], [0.24, 0.6], [0.23, 1.05]], 7, c);
  p.lathe(0, h - 0.05, 0, [[0.24, 0], [0.27, 0.35], [0.1, 0.56], [0.08, 0.62]], 7, [c[0] * 1.2, c[1] * 1.2, c[2] * 1.2]);
  p.lathe(0, h + 0.55, 0, [[0.05, 0], [0.13, 0.08], [0.14, 0.2], [0.04, 0.31]], 7, rgb("#4a3226"));
  if (umbrella) { p.strut([0.2, h + 0.1, 0.1], [0.2, h + 1.15, 0.1], 0.035, INK); p.lathe(0.2, h + 0.85, 0.1, [[0.85, 0], [0.5, 0.2], [0.02, 0.32]], 8, INK); p.lathe(0.2, h + 0.85, 0.1, [[0.02, 0.3], [0.85, 0]], 8, rgb("#2d3a3a")); }
}
/** Peepal tree with cut-paper leaves. */
export function tree(p: Paper, x: number, z: number, s: number, r: () => number) {
  p.at(x, GROUND, z);
  p.lathe(0, 0, 0, [[1.5 * s, 0], [0.8 * s, 1.2], [0.62 * s, 4.5 * s]], 7, WOOD_DARK, { cell: 1.5 }); p.lathe(0, 0, 0, [[2.9, 0], [2.9, 0.7], [0.1, 0.72]], 8, STONE);
  for (let b = 0; b < 7; b++) { const a = b * 0.9, e: V3 = [Math.cos(a) * 4.4 * s, (6.5 + (b % 3)) * s, Math.sin(a) * 4.4 * s]; p.strut([0, 4 * s, 0], e, 0.3, WOOD_DARK); }
  for (let k = 0; k < 230; k++) {
    const a = r() * 6.28, q = Math.pow(r(), 0.6) * 6.4 * s, y = (6.2 + r() * 4.8 * (1 - q / (9 * s))) * s, w = 0.8 + r() * 1.1, x0 = Math.cos(a) * q, z0 = Math.sin(a) * q, t = r() * 6.28, dx = Math.cos(t) * w, dz = Math.sin(t) * w;
    const c: V3 = [LEAF[0] * (0.7 + r() * 0.7), LEAF[1] * (0.7 + r() * 0.7), LEAF[2]];
    const q0: V3 = [x0 - dx, y - w * 0.4, z0 - dz], q1: V3 = [x0 + dx, y - w * 0.5, z0 + dz], q2: V3 = [x0 + dx * 0.4, y + w * 0.7, z0 + dz * 0.4], q3: V3 = [x0 - dx * 0.7, y + w * 0.5, z0 - dz * 0.7];
    p.quad(q0, q1, q2, q3, c); p.quad(q3, q2, q1, q0, c);
  }
}
/** Old cast-iron street lamp. `reach` points the arm along local x. */
export function lampPost(p: Paper, lamps: Lamp[], x: number, z: number, reach: 1 | -1, turn = 0) {
  p.at(x, GROUND, z, turn);
  p.lathe(0, 0, 0, [[0.3, 0], [0.2, 0.5], [0.09, 0.8], [0.08, 4.4]], 6, INK); p.strut([0, 4.3, 0], [reach * 1.3, 4.75, 0], 0.09, INK);
  p.lathe(reach * 1.35, 4.4, 0, [[0.34, 0], [0.12, 0.3]], 8, INK); p.box(reach * 1.35, 4.28, 0, 0.3, 0.14, 0.3, AMBER, { glow: 6 });
  lamps.push({ p: [x + Math.cos(turn) * reach * 1.35, GROUND + 4.1, z - Math.sin(turn) * reach * 1.35], color: AMBER, power: 1.35, radius: 3.8 });
}
/** Roofs seen from above, on the way between districts: water tanks, parapets and a few lit windows. */
export function roofs(p: Paper, x0: number, x1: number, z0: number, z1: number, r: () => number, keep: (x: number, z: number) => boolean = () => true) {
  p.at(0, 0, 0);
  for (let x = x0; x < x1; x += 13.5) for (let z = z0; z < z1; z += 12.5) {
    const cx = x + r() * 3.5, cz = z + r() * 3, h = 6 + r() * 8.5, w = 8.5 + r() * 3.5, d = 8 + r() * 3.5, c = PLASTER[Math.floor(r() * 6)]!; if (!keep(cx, cz)) continue;
    p.box(cx, GROUND - 0.4, cz, w, h, d, c, { cell: 20 }); p.box(cx, GROUND + h - 0.4, cz, w + 0.5, 0.35, d + 0.5, STONE_DARK, { cell: 20 });
    if (r() > 0.45) p.box(cx + w * 0.22, GROUND + h - 0.1, cz - d * 0.2, 1.7, 1.5, 1.7, INK, { cell: 20 });
    if (r() > 0.6) p.box(cx - w * 0.2, GROUND + h - 0.1, cz + d * 0.15, 3, 2.3, 2.6, c, { cell: 20 });
    if (r() > 0.55) { const y = GROUND + h + 0.1, side = r() > 0.5 ? 1 : -1; p.box(cx + side * w * 0.3, y, cz - d * 0.1, 0.09, 2.2, 0.09, INK); p.box(cx + side * w * 0.3, y + 2.15, cz - d * 0.1, 0.32, 0.26, 0.32, AMBER, { glow: 3 }); p.quad([cx + side * w * 0.3 - 1.7, y - 0.12, cz - d * 0.1 + 1.7], [cx + side * w * 0.3 + 1.7, y - 0.12, cz - d * 0.1 + 1.7], [cx + side * w * 0.3 + 1.7, y - 0.12, cz - d * 0.1 - 1.7], [cx + side * w * 0.3 - 1.7, y - 0.12, cz - d * 0.1 - 1.7], [0.5, 0.2, 0.06], { glow: 0.45 }); }
    for (let k = 0; k < 9; k++) { if (r() > 0.66) continue; const side = Math.floor(r() * 4), u = (r() - 0.5) * 0.7, y = GROUND + 1.4 + Math.floor(r() * (h / 3.2)) * 3, g = { glow: 0.95, phase: 0.2 + r() * 0.9 }, col = WINDOW[k % 4]!;
      if (side < 2) p.box(cx + u * w, y, cz + (side ? 1 : -1) * (d / 2 + 0.03), 0.95, 1.5, 0.06, col, g); else p.box(cx + (side === 2 ? 1 : -1) * (w / 2 + 0.03), y, cz + u * d, 0.06, 1.5, 0.95, col, g); }
  }
}
