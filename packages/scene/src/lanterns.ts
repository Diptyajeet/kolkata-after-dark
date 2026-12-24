import { BufferAttribute, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Ray } from "three/webgpu";
import { cluster, PointTree, type Lantern } from "@kad/shared";
import { haloMaterial, lanternMaterial } from "./materials";
import { rgb, type Lamp, type V3 } from "./paper";

const TINTS: V3[] = [rgb("#ff9b45"), rgb("#ffab58"), rgb("#ff8a35"), rgb("#ffb870"), rgb("#ff9b45"), rgb("#ff9b45"), rgb("#ffab58"), rgb("#ffb264"), rgb("#f0522c")];
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

type Item = { id: string; anchorId: string; x: number; y: number; z: number; phase: number; tint: V3; bright: number; want: number; rise: number };
const NEAR = 75, GROUPED = 130, RISE_SECONDS = 7;

function lanternGeometry(): InstancedBufferGeometry {
  const pos: number[] = [], nor: number[] = [], frame: number[] = [], idx: number[] = [];
  const turn = (profile: [number, number][], isFrame: number, sides: number) => {
    const base = pos.length / 3;
    profile.forEach(([r, y], j) => {
      const a = profile[Math.max(0, j - 1)]!, b = profile[Math.min(profile.length - 1, j + 1)]!;
      const slope = Math.atan2(a[0] - b[0], b[1] - a[1]);
      for (let i = 0; i <= sides; i++) {
        const t = (i / sides) * Math.PI * 2;
        pos.push(Math.sin(t) * r, y, Math.cos(t) * r);
        nor.push(Math.sin(t) * Math.cos(slope), Math.sin(slope), Math.cos(t) * Math.cos(slope)); frame.push(isFrame);
      }
    });
    for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < sides; i++) { const q = base + j * (sides + 1) + i; idx.push(q, q + 1, q + sides + 2, q, q + sides + 2, q + sides + 1); }
  };
  turn([[0.13, -0.9], [0.24, -0.8], [0.31, -0.66], [0.335, -0.5], [0.31, -0.34], [0.24, -0.2], [0.14, -0.1]], 0, 12);
  turn([[0.0, -0.93], [0.145, -0.93], [0.145, -0.88]], 1, 10);
  turn([[0.155, -0.12], [0.155, -0.05], [0.012, -0.03], [0.012, 0.06]], 1, 10);
  turn([[0.012, -1.12], [0.03, -1.06], [0.012, -0.93]], 1, 5);
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute("frame", new BufferAttribute(new Float32Array(frame), 1)); g.setIndex(idx);
  return g;
}

const dynamic = (n: number, size: number) => { const a = new InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(DynamicDrawUsage); return a; };

/** All lanterns in two draw calls: paper bodies nearby, and one soft light for every lantern or group. */
export class LanternField {
  readonly group = new Group();
  private items = new Map<string, Item>();
  private list: Item[] = [];
  private tree = new PointTree<Item>([]);
  private near: Mesh; private halo: Mesh;
  private nPos; private nState; private nTint; private hPos; private hData; private hCol;
  private lastX = Infinity; private lastZ = Infinity; private dirty = true;
  private still = false;

  constructor(private readonly nearMax: number, private readonly max: number, private readonly lamps: () => readonly Lamp[]) {
    this.nPos = dynamic(nearMax, 3); this.nState = dynamic(nearMax, 3); this.nTint = dynamic(nearMax, 3);
    this.hPos = dynamic(max, 3); this.hData = dynamic(max, 3); this.hCol = dynamic(max, 3);
    this.near = new Mesh(lanternGeometry(), lanternMaterial(this.nPos, this.nState, this.nTint));
    const quad = new InstancedBufferGeometry(); const plane = new PlaneGeometry(1, 1); quad.index = plane.index; quad.attributes = plane.attributes;
    this.halo = new Mesh(quad, haloMaterial(this.hPos, this.hData, this.hCol));
    this.near.frustumCulled = this.halo.frustumCulled = false; this.halo.renderOrder = 20;
    this.group.add(this.near, this.halo);
  }

  setReducedMotion(on: boolean) { this.still = on; }

  /** `arriving` lanterns rise from the river and drift to their place. The others are simply there. */
  set(lanterns: readonly Lantern[], arriving: ReadonlySet<string> = new Set()) {
    const next = new Map<string, Item>();
    for (const l of lanterns) {
      const old = this.items.get(l.id), h = hash(l.id);
      next.set(l.id, old ? Object.assign(old, { anchorId: l.anchorId, x: l.x, y: l.y, z: l.z }) : { id: l.id, anchorId: l.anchorId, x: l.x, y: l.y, z: l.z, phase: h, tint: TINTS[Math.floor(h * TINTS.length)]!, bright: 1, want: 1, rise: arriving.has(l.id) && !this.still ? 0 : 1 });
    }
    this.items = next; this.list = [...next.values()]; this.tree = new PointTree(this.list); this.dirty = true;
  }

  /** Search and threads: chosen lanterns brighten and the rest dim. Null restores all. */
  emphasise(ids: ReadonlySet<string> | null) { for (const i of this.list) i.want = ids === null ? 1 : ids.has(i.id) ? 1.5 : 0.12; this.dirty = true; }

  pick(ray: Ray, radius = 0.55): string | null { return this.tree.pick(ray.origin, ray.direction, radius, 0.011)?.id ?? null; }
  get(id: string) { return this.items.get(id); }
  get size() { return this.list.length; }

  private place(i: Item): V3 {
    if (i.rise >= 1) return [i.x, i.y, i.z];
    const t = i.rise, e = 1 - Math.pow(1 - t, 3), fromX = i.x - 9, fromZ = i.z + 10;
    return [fromX + (i.x - fromX) * e + Math.sin(t * 9) * (1 - t) * 1.6, 0.6 + (i.y - 0.6) * e + Math.sin(t * Math.PI) * 6.5, fromZ + (i.z - fromZ) * e + Math.cos(t * 7) * (1 - t) * 1.2];
  }

  /** Returns true while something is still moving. */
  update(x: number, y: number, z: number, dt: number): boolean {
    let moving = false;
    for (const i of this.list) {
      if (i.bright !== i.want) { const d = i.want - i.bright; i.bright = Math.abs(d) < 0.01 ? i.want : i.bright + d * Math.min(1, dt * 4); moving = true; }
      if (i.rise < 1) { i.rise = Math.min(1, i.rise + dt / RISE_SECONDS); moving = true; }
    }
    if (!moving && !this.dirty && (x - this.lastX) ** 2 + (z - this.lastZ) ** 2 < 9) return false;
    this.lastX = x; this.lastZ = z; this.dirty = false;

    const ranked = this.list.map((i) => ({ i, d: (i.x - x) ** 2 + (i.y - y) ** 2 + (i.z - z) ** 2 }));
    const close = ranked.filter((r) => r.d < NEAR * NEAR).sort((a, b) => a.d - b.d).slice(0, this.nearMax);
    close.forEach(({ i }, k) => { this.nPos.setXYZ(k, ...this.place(i)); this.nState.setXYZ(k, i.phase, i.bright, 0); this.nTint.setXYZ(k, ...i.tint); });
    (this.near.geometry as InstancedBufferGeometry).instanceCount = close.length;

    let h = 0;
    const halo = (px: number, py: number, pz: number, size: number, phase: number, power: number, c: V3) => {
      if (h >= this.max) return;
      this.hPos.setXYZ(h, px, py, pz); this.hData.setXYZ(h, size, phase, power); this.hCol.setXYZ(h, ...c); h++;
    };
    const far: Item[] = [];
    for (const { i, d } of ranked) {
      if (d > GROUPED * GROUPED && i.bright === 1 && i.rise >= 1) { far.push(i); continue; }
      const p = this.place(i); { const chosen = Math.max(0, i.bright - 1) * 2; halo(p[0], p[1] - 0.52, p[2], 3.3 + chosen * (4 + Math.sqrt(d) * 0.09), i.phase, 0.62 * i.bright + chosen * 2, i.tint); }
    }
    for (const c of cluster(far, 7)) halo(c.x, c.y - 0.5, c.z, 3 + Math.min(4, c.count * 0.35), (c.x * 0.13) % 1, Math.min(1.8, 0.5 + c.count * 0.16), TINTS[0]!);
    for (const l of this.lamps()) halo(l.p[0], l.p[1], l.p[2], 2.2 + l.radius * 0.75, 0.31, 0.32 * Math.min(1.6, l.power), l.color);
    (this.halo.geometry as InstancedBufferGeometry).instanceCount = h;
    for (const a of [this.nPos, this.nState, this.nTint, this.hPos, this.hData, this.hCol]) a.needsUpdate = true;
    return moving;
  }

  /** The nearest lanterns, as lights for the wet surfaces. */
  asLamps(x: number, z: number, n: number): Lamp[] {
    return this.list.map((i) => ({ i, d: (i.x - x) ** 2 + (i.z - z) ** 2 })).sort((a, b) => a.d - b.d).slice(0, n)
      .map(({ i }) => { const p = this.place(i); return { p: [p[0], p[1] - 0.5, p[2]] as V3, color: i.tint, power: 0.62 * i.bright, radius: 2 }; });
  }

  dispose() { for (const m of [this.near, this.halo]) { m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); } }
}
