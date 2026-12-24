/* No Three.js here: this file also runs in a Web Worker, which should stay small. */
export type V3 = [number, number, number];
export type Lamp = { p: V3; color: V3; power: number; radius: number };
type Opts = { cell?: number; glow?: number; phase?: number; shade?: number };

/** Plain arrays, ready to be handed from the worker to the page without copying. */
export type Baked = { position: Float32Array; normal: Float32Array; albedo: Float32Array; baked: Float32Array; glow: Float32Array; index: Uint32Array | Uint16Array };
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
export const rgb = (hex: string): V3 => { const n = parseInt(hex.slice(1), 16); return [linear((n >> 16) / 255), linear(((n >> 8) & 255) / 255), linear((n & 255) / 255)]; };
export const AMBER = rgb("#ff9a3c");
export const WARM = rgb("#ffb765");
export const FESTIVE = rgb("#ff3b22");

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);

/** Repeatable random numbers, so the city is the same on every visit and in every screenshot. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Collects simple shapes into one mesh, then bakes lamp light into its vertices.
 * One Paper is one draw call, however many shapes it holds.
 */
export class Paper {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private glow: number[] = []; private idx: number[] = [];
  private ox = 0; private oz = 0; private oy = 0; private cos = 1; private sin = 0;

  /** Place the shapes that follow relative to a point, turned around y. */
  at(x: number, y: number, z: number, turn = 0) { this.ox = x; this.oy = y; this.oz = z; this.cos = Math.cos(turn); this.sin = Math.sin(turn); return this; }
  private world(p: V3): V3 { return [this.ox + p[0] * this.cos + p[2] * this.sin, this.oy + p[1], this.oz - p[0] * this.sin + p[2] * this.cos]; }

  /** Corners run anticlockwise when seen from the front. */
  quad(a0: V3, b0: V3, c0: V3, d0: V3, color: V3, o: Opts = {}) {
    const a = this.world(a0), b = this.world(b0), c = this.world(c0), d = this.world(d0);
    const n = norm(cross(sub(b, a), sub(d, a)));
    const cell = o.cell ?? 6;
    const nu = Math.min(80, Math.max(1, Math.ceil(Math.max(len(sub(b, a)), len(sub(c, d))) / cell)));
    const nv = Math.min(80, Math.max(1, Math.ceil(Math.max(len(sub(d, a)), len(sub(c, b))) / cell)));
    const base = this.pos.length / 3;
    const shade = o.shade ?? 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = lerp(lerp(a, b, i / nu), lerp(d, c, i / nu), j / nv);
      const k = 1 - shade * (1 - j / nv);
      this.pos.push(...p); this.nor.push(...n); this.col.push(color[0] * k, color[1] * k, color[2] * k);
      this.glow.push(o.glow ?? 0, o.phase ?? 0);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const q = base + j * (nu + 1) + i;
      this.idx.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1);
    }
    return this;
  }

  /** Box by centre-bottom position. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: V3, o: Opts = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
    const s = { shade: 0.35, ...o };
    this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], color, s);
    this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], color, s);
    this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], color, s);
    this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], color, s);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], color, { ...o, shade: 0 });
    this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], color, { ...o, shade: 0 });
    return this;
  }

  /** Square bar between two points. */
  strut(a: V3, b: V3, w: number, color: V3, o: Opts = {}) {
    const dir = norm(sub(b, a));
    const up: V3 = Math.abs(dir[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    const s = norm(cross(dir, up)), t = cross(s, dir), h = w / 2;
    const at = (p: V3, i: number, j: number): V3 => [p[0] + (s[0] * i + t[0] * j) * h, p[1] + (s[1] * i + t[1] * j) * h, p[2] + (s[2] * i + t[2] * j) * h];
    const ring: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < 4; k++) {
      const [i, j] = ring[k]!, [m, n] = ring[(k + 1) % 4]!;
      this.quad(at(a, m, n), at(a, i, j), at(b, i, j), at(b, m, n), color, { cell: 12, ...o });
    }
    return this;
  }

  /** Turned shape. Profile points are [radius, height], from bottom to top. */
  lathe(x: number, y: number, z: number, profile: [number, number][], sides: number, color: V3, o: Opts = {}) {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2;
      for (let j = 0; j < profile.length - 1; j++) {
        const [r0, h0] = profile[j]!, [r1, h1] = profile[j + 1]!;
        this.quad(
          [x + Math.sin(a) * r0, y + h0, z + Math.cos(a) * r0], [x + Math.sin(b) * r0, y + h0, z + Math.cos(b) * r0],
          [x + Math.sin(b) * r1, y + h1, z + Math.cos(b) * r1], [x + Math.sin(a) * r1, y + h1, z + Math.cos(a) * r1], color, o);
      }
    }
    return this;
  }

  /** Hanging wire. */
  wire(a: V3, b: V3, sag: number, w: number, color: V3, parts = 8) {
    let last = a;
    for (let i = 1; i <= parts; i++) {
      const p = lerp(a, b, i / parts); p[1] -= Math.sin((i / parts) * Math.PI) * sag;
      this.strut(last, p, w, color); last = p;
    }
    return this;
  }

  get vertexCount() { return this.pos.length / 3; }

  build(lamps: readonly Lamp[] = []): Baked {
    const n = this.vertexCount, light = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = this.pos[i * 3]!, y = this.pos[i * 3 + 1]!, z = this.pos[i * 3 + 2]!;
      const nx = this.nor[i * 3]!, ny = this.nor[i * 3 + 1]!, nz = this.nor[i * 3 + 2]!;
      for (const l of lamps) {
        const dx = l.p[0] - x, dy = l.p[1] - y, dz = l.p[2] - z, d2 = dx * dx + dy * dy + dz * dz, reach = l.radius * 5;
        if (d2 > reach * reach) continue;
        const d = Math.sqrt(d2) || 1;
        const facing = Math.max(0, ((nx * dx + ny * dy + nz * dz) / d) * 0.85 + 0.15);
        const edge = 1 - d / reach;
        const e = (l.power * facing * edge * edge) / (1 + d2 / (l.radius * l.radius));
        light[i * 3]! += l.color[0] * e; light[i * 3 + 1]! += l.color[1] * e; light[i * 3 + 2]! += l.color[2] * e;
      }
    }
    return { position: new Float32Array(this.pos), normal: new Float32Array(this.nor), albedo: new Float32Array(this.col), baked: light, glow: new Float32Array(this.glow), index: n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx) };
  }
}
