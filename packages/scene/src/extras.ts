import { BufferAttribute, BufferGeometry, CatmullRomCurve3, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, Quaternion, Vector3 } from "three/webgpu";
import { attribute, mix, positionLocal, vec3 } from "three/tsl";
import { threadMaterial } from "./materials";
import type { District } from "./district";
import { world } from "./world";

/** Threads: light that runs from lantern to lantern. */
export function threadMesh(points: readonly [number, number, number][]): Mesh | null {
  if (points.length < 2) return null;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], up = new Vector3(0, 1, 0);
  for (let i = 0; i < points.length - 1; i++) {
    const a = new Vector3(...points[i]!), b = new Vector3(...points[i + 1]!); a.y -= 0.5; b.y -= 0.5;
    const mid = a.clone().add(b).multiplyScalar(0.5); mid.y += Math.min(14, a.distanceTo(b) * 0.16) + 0.6;
    const c = new CatmullRomCurve3([a, mid, b]), n = 28;
    for (const flat of [true, false]) for (let k = 0; k <= n; k++) {
      const p = c.getPoint(k / n), t = c.getTangent(k / n), s = flat ? new Vector3().crossVectors(t, up).normalize() : up.clone(), w = 0.055 + a.distanceTo(b) * 0.0009;
      const base = pos.length / 3; pos.push(p.x + s.x * w, p.y + s.y * w, p.z + s.z * w, p.x - s.x * w, p.y - s.y * w, p.z - s.z * w); uv.push(i + k / n, 0, i + k / n, 1);
      if (k < n) idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx);
  const m = new Mesh(g, threadMaterial()); m.renderOrder = 25; m.frustumCulled = false; return m;
}

export type Boat = readonly [id: string, x: number, z: number];
const MAX_BOATS = 60;
/** Other visitors, as folded paper boats that drift toward where they were last seen. */
export class Boats {
  readonly mesh: InstancedMesh; private at = new Map<string, { x: number; z: number; turn: number }>();
  constructor() {
    const v = [[-1, 0.62, 0], [-0.55, 0, 0.2], [0.55, 0, 0.2], [1, 0.62, 0], [0, 0.4, 0.42], [-0.55, 0, -0.2], [0.55, 0, -0.2], [0, 0.4, -0.42], [0, 1.15, 0], [-0.5, 0.36, 0], [0.5, 0.36, 0]];
    const f = [0, 1, 4, 1, 2, 4, 2, 3, 4, 0, 7, 5, 5, 7, 6, 6, 7, 3, 1, 5, 6, 1, 6, 2, 9, 10, 8, 10, 9, 8];
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(f.flatMap((i) => v[i]!)), 3)); g.computeVertexNormals();
    const m = new MeshBasicNodeMaterial(), n = attribute("normal", "vec3") as unknown as { y: { mul(v: number): { add(v: number): never } } };
    m.colorNode = mix(vec3(0.62, 0.6, 0.52), vec3(1, 0.72, 0.42), positionLocal.y.oneMinus()).mul((world.ambient as never as { mul(v: number): { add(v: never): never } }).mul(3).add(vec3(0.16, 0.1, 0.05) as never)).mul(n.y.mul(0.25).add(0.85)); m.fog = false;
    this.mesh = new InstancedMesh(g, m, MAX_BOATS); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  update(boats: readonly Boat[], track: District["boatTrack"], time: number, dt: number) {
    if (!track) { this.mesh.count = 0; return; }
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), size = new Vector3(1.05, 1.05, 1.05), live = new Set<string>(); let n = 0;
    for (const [id, bx, bz] of boats.slice(0, MAX_BOATS)) {
      const x = track.x + bx * track.w / 2, z = track.z + bz * track.d / 2; live.add(id);
      const b = this.at.get(id) ?? { x, z, turn: 0 }; this.at.set(id, b);
      const dx = x - b.x, dz = z - b.z; if (Math.hypot(dx, dz) > 0.3) b.turn += Math.atan2(Math.sin(Math.atan2(-dz, dx) - b.turn), Math.cos(Math.atan2(-dz, dx) - b.turn)) * Math.min(1, dt * 1.5);
      b.x += dx * Math.min(1, dt * 0.9); b.z += dz * Math.min(1, dt * 0.9);
      q.setFromAxisAngle(up, b.turn + Math.sin(time * 0.7 + bx * 9) * 0.12); m.compose(new Vector3(b.x, Math.sin(time * 1.3 + bz * 11) * 0.07 - 0.04, b.z), q, size); this.mesh.setMatrixAt(n++, m);
    }
    for (const id of this.at.keys()) if (!live.has(id)) this.at.delete(id);
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as MeshBasicNodeMaterial).dispose(); this.mesh.dispose(); }
}
