import { BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, SphereGeometry, type Material } from "three/webgpu";
import { TIERS, type DistrictId, type Tier } from "@kad/shared";
import type { District } from "./district";
import { mistMaterial, paperMaterial, rainMaterial, skyMaterial, waterMaterial } from "./materials";
import { rng } from "./paper";
import { buildHowrah } from "./howrah";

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
  return { group, sky, dispose: () => disposeTree(group) };
}

const BUILDERS: Partial<Record<DistrictId, () => District>> = { howrah: buildHowrah };
export const hasDistrict = (id: DistrictId) => id in BUILDERS;

export type LoadedDistrict = { id: DistrictId; group: Group; data: District; dispose(): void };
export function loadDistrict(id: DistrictId, tier: LiveTier): LoadedDistrict | null {
  const data = BUILDERS[id]?.();
  if (!data) return null;
  const group = new Group(); group.name = id;
  const paper = paperMaterial(tier), wet = paperMaterial(tier, { wet: true }), mirror = paperMaterial(tier, { mirror: true });
  for (const part of data.parts) {
    group.add(new Mesh(part.geometry, part.kind === "wet" ? wet : paper));
    if (part.mirror && TIERS[tier].reflection !== "planar") { const m = new Mesh(part.geometry, mirror); m.scale.y = -1; m.renderOrder = 2; m.frustumCulled = false; group.add(m); }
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

/** Other visitors as folded paper boats. */
export function paperBoat(): InstancedBufferGeometry {
  const v = [[-1, 0.62, 0], [-0.55, 0, 0.18], [0.55, 0, 0.18], [1, 0.62, 0], [0, 0.42, 0.42], [-0.55, 0, -0.18], [0.55, 0, -0.18], [0, 0.42, -0.42], [0, 1, 0], [-0.5, 0.36, 0], [0.5, 0.36, 0]];
  const f = [0, 1, 4, 1, 2, 4, 2, 3, 4, 0, 7, 5, 5, 7, 6, 6, 7, 3, 1, 5, 6, 1, 6, 2, 9, 10, 8, 10, 9, 8];
  const pos = f.flatMap((i) => v[i]!);
  const g = new InstancedBufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
  return g;
}
