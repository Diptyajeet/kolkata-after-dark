export type Point3 = { x: number; y: number; z: number };
export const CELL = 40;
export const cellKey = (x: number, z: number) => `${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`;

/** Group far lanterns that share a small cell, so a crowd becomes one brighter point. */
export function cluster<T extends Point3>(items: readonly T[], size: number): { x: number; y: number; z: number; count: number }[] {
  const cells = new Map<string, { x: number; y: number; z: number; count: number }>();
  for (const p of items) {
    const key = `${Math.floor(p.x / size)}:${Math.floor(p.y / size)}:${Math.floor(p.z / size)}`;
    const c = cells.get(key);
    if (c) { c.x += p.x; c.y += p.y; c.z += p.z; c.count++; }
    else cells.set(key, { x: p.x, y: p.y, z: p.z, count: 1 });
  }
  return [...cells.values()].map((c) => ({ x: c.x / c.count, y: c.y / c.count, z: c.z / c.count, count: c.count }));
}

type Node = { min: number[]; max: number[]; items?: number[]; left?: Node; right?: Node };
const axis = (p: Point3, a: number) => (a === 0 ? p.x : a === 1 ? p.y : p.z);

/** Small bounding-box tree over points. Picking visits only the boxes the ray passes near. */
export class PointTree<T extends Point3> {
  private root: Node | null;
  /** Points tested by the last pick, so a test can prove that it does not visit everything. */
  tested = 0;
  constructor(private readonly points: readonly T[]) {
    this.root = points.length ? this.build(points.map((_, i) => i)) : null;
  }
  private build(ids: number[]): Node {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const i of ids) for (let a = 0; a < 3; a++) {
      const v = axis(this.points[i]!, a);
      if (v < min[a]!) min[a] = v;
      if (v > max[a]!) max[a] = v;
    }
    if (ids.length <= 6) return { min, max, items: ids };
    let a = 0;
    for (let b = 1; b < 3; b++) if (max[b]! - min[b]! > max[a]! - min[a]!) a = b;
    ids.sort((i, j) => axis(this.points[i]!, a) - axis(this.points[j]!, a));
    const mid = ids.length >> 1;
    return { min, max, left: this.build(ids.slice(0, mid)), right: this.build(ids.slice(mid)) };
  }
  /** Best point near a ray. The allowed miss grows with distance, so small far lanterns stay easy to choose. */
  pick(o: Point3, d: Point3, radius: number, slope: number, far = 400): T | null {
    this.tested = 0;
    let best: T | null = null, bestScore = Infinity;
    const reach = radius + slope * far;
    const hits = (n: Node) => {
      let t0 = 0, t1 = far;
      for (let a = 0; a < 3; a++) {
        const oa = axis(o, a), da = axis(d, a), lo = n.min[a]! - reach, hi = n.max[a]! + reach;
        if (Math.abs(da) < 1e-9) { if (oa < lo || oa > hi) return false; continue; }
        const u = (lo - oa) / da, v = (hi - oa) / da;
        t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
        if (t0 > t1) return false;
      }
      return true;
    };
    const visit = (n: Node) => {
      if (!hits(n)) return;
      if (n.items) {
        for (const i of n.items) {
          this.tested++;
          const p = this.points[i]!;
          const px = p.x - o.x, py = p.y - o.y, pz = p.z - o.z;
          const t = px * d.x + py * d.y + pz * d.z;
          if (t <= 0 || t > far) continue;
          const miss = Math.hypot(px - d.x * t, py - d.y * t, pz - d.z * t);
          const allowed = radius + slope * t;
          if (miss > allowed) continue;
          const score = miss / allowed + t / far;
          if (score < bestScore) { bestScore = score; best = p; }
        }
        return;
      }
      visit(n.left!); visit(n.right!);
    };
    if (this.root) visit(this.root);
    return best;
  }
}
