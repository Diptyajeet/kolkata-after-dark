import { BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, SphereGeometry, type Material } from "three/webgpu";
import { TIERS, type DistrictId, type Tier } from "@kad/shared";
import type { District } from "./district";
import { mistMaterial, paperMaterial, rainMaterial, skyMaterial, waterMaterial } from "./materials";
import { rng, type Baked } from "./paper";

type LiveTier = Exclude<Tier, "still">;

/** Sky and rain: shared by every district. */
export function buildAir(tier: LiveTier) {
  const group = new Group();
  const sky = new Mesh(new SphereGeometry(900, 32, 20), skyMaterial(tier)); sky.renderOrder = -10; sky.frustumCulled = false;
  const plane = new PlaneGeometry(1, 1), drops = new InstancedBufferGeometry(); drops.index = plane.index; drops.attributes = plane.attributes;
  const n = TIERS[tier].rainDrops, r = rng(3), seed = new Float32Array(n * 3).map(() => r());
  drops.instanceCount = n;
  const rain = new Mesh(drops, rainMaterial(new InstancedBufferAttribute(seed, 3))); rain.frustumCulled = false; rain.renderOrder = 30;
  group.add(sky, rain);
  return { group, sky, rain, dispose: () => disposeTree(group) };
}

/** Asks the worker for a district. The builders load on the page only where a worker cannot start. */
class Workshop {
  private worker: Worker | null = null; private waiting = new Map<DistrictId, (d: District) => void>();
  make(id: DistrictId, done: (d: District) => void) {
    this.waiting.set(id, done);
    const here = () => { this.worker = null; for (const [w, f] of this.waiting) void import("./builders").then((m) => f(m.BUILDERS[w]())); this.waiting.clear(); };
    try { this.worker ??= Object.assign(new Worker(new URL("./build.worker.ts", import.meta.url), { type: "module" }), { onmessage: ({ data }: MessageEvent<District>) => { const f = this.waiting.get(data.id); this.waiting.delete(data.id); f?.(data); }, onerror: here }); this.worker!.postMessage(id); } catch { here(); }
  }
  close() { this.waiting.clear(); this.worker?.terminate(); this.worker = null; }
}
function toGeometry(b: Baked): BufferGeometry {
  const g = new BufferGeometry(); g.setIndex(new BufferAttribute(b.index, 1));
  for (const [name, size] of [["position", 3], ["normal", 3], ["albedo", 3], ["baked", 3], ["glow", 2]] as const) g.setAttribute(name, new BufferAttribute(b[name], size));
  return g;
}

export type LoadedDistrict = { id: DistrictId; group: Group; data: District; dispose(): void };
export function raise(data: District, tier: LiveTier): LoadedDistrict {
  const id = data.id;
  const group = new Group(); group.name = id;
  const paper = paperMaterial(tier), wet = paperMaterial(tier, { wet: true }), mirror = paperMaterial(tier, { mirror: true });
  for (const part of data.parts) {
    const geometry = toGeometry(part.geometry);
    group.add(new Mesh(geometry, part.kind === "wet" ? wet : paper));
    if (part.mirror && TIERS[tier].reflection !== "planar") { const m = new Mesh(geometry, mirror); m.scale.y = -1; m.renderOrder = 2; m.frustumCulled = false; group.add(m); }
  }
  if (data.water) {
    const { material, target } = waterMaterial(tier), g = new PlaneGeometry(data.water.w, data.water.d); g.rotateX(-Math.PI / 2);
    // The mirrored copy sits under the surface, so the surface must not hide it.
    if (TIERS[tier].reflection !== "planar") material.depthWrite = false;
    const w = new Mesh(g, material); w.position.set(data.water.x, 0, data.water.z); w.renderOrder = 1;
    if (target) w.add(target);
    group.add(w);
  }
  data.mist.slice(0, TIERS[tier].mistLayers).forEach(([x, y, z, w, h, s], i) => {
    const card = new Mesh(new PlaneGeometry(w, h), mistMaterial(s, i * 3.1)); card.position.set(x, y + h / 2, z); card.renderOrder = 5 + i; group.add(card);
  });
  return { id, group, data, dispose: () => { disposeTree(group); mirror.dispose(); wet.dispose(); paper.dispose(); } };
}

export function disposeTree(root: Group) {
  root.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } });
  root.removeFromParent();
}

const LOAD_AT = 240, DROP_AT = 300;
/** Keeps only nearby districts in memory. */
export class Streamer {
  readonly loaded = new Map<DistrictId, LoadedDistrict>();
  private clock = 1; private readonly asked = new Set<DistrictId>(); private readonly ready: District[] = []; private readonly workshop = new Workshop();
  constructor(private readonly tier: LiveTier, private readonly add: (d: LoadedDistrict) => void, private readonly onReady: () => void) {}
  /** Returns true when the set of districts changed. */
  update(x: number, z: number, dt: number, to: { x: number; z: number }): boolean {
    this.clock += dt; if (this.clock < 0.4 && !(this.ready.length && !this.loaded.size)) return false; this.clock = 0;
    let changed = false;
    // One district per check, so two are never sent to the graphics card in the same frame.
    const next = this.ready.shift(); if (next) { this.asked.delete(next.id); const d = raise(next, this.tier); this.loaded.set(next.id, d); this.add(d); changed = true; }
    for (const id of Object.keys(CENTRES) as DistrictId[]) {
      const [cx, cz] = CENTRES[id], near = Math.hypot(to.x - cx, to.z - cz), d = Math.min(Math.hypot(x - cx, z - cz), near), here = this.loaded.get(id);
      if (here && d > DROP_AT) { here.dispose(); this.loaded.delete(id); changed = true; }
      else if (!here && !this.asked.has(id) && d < LOAD_AT) { this.asked.add(id); this.workshop.make(id, (made) => { this.ready.push(made); this.onReady(); }); }
    }
    return changed;
  }
  /** True once the district around a point is there. */
  has(x: number, z: number): boolean { let best: DistrictId = "howrah", d = Infinity; for (const id of Object.keys(CENTRES) as DistrictId[]) { const q = Math.hypot(x - CENTRES[id][0], z - CENTRES[id][1]); if (q < d) { d = q; best = id; } } return this.loaded.has(best); }
  get lamps() { return [...this.loaded.values()].flatMap((d) => d.data.lamps); }
  dispose() { this.workshop.close(); this.ready.length = 0; this.asked.clear(); for (const d of this.loaded.values()) d.dispose(); this.loaded.clear(); }
}
const CENTRES: Record<DistrictId, readonly [number, number]> = { howrah: [30, -45], "college-street": [300, 40], kumartuli: [300, -230] };
