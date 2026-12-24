import { Vector3 } from "three/webgpu";
import type { CameraEvent, CameraState, DistrictId } from "@kad/shared";
import { lens, newPose, poseAt, STOPS, type Pose } from "./path";

/** Where to stand when visiting a lantern, by kind of place: a direction away from it that is clear of walls. */
const VIEW: Record<string, [number, number]> = {
  string: [-0.75, 0.66], steps: [-0.35, 0.94], tea: [-0.96, 0.28], chhatri: [-0.8, 0.6], boats: [0.55, 0.83], bridge: [0.1, 1], river: [0.5, 0.87],
  stalls: [0.35, 0], wires: [-0.8, 0.6], balconies: [0.4, 0], tram: [0.5, 0.87], workshops: [0, 0.4], lane: [0.25, 0.97], pandal: [0.15, 0.99], courtyard: [0.3, 0.95],
};
/** Where to stand to see many lanterns of one district at once. */
const OVERLOOK: Record<DistrictId, [number, number, number]> = { howrah: [2, 17, 14], "college-street": [262, 15, 41], kumartuli: [300, 17, -170] };
export type Group = { x: number; y: number; z: number; district: DistrictId };
export type Lookup = (id: string) => { x: number; y: number; z: number; spot: string; inward: number } | undefined;

const MOVE_SECONDS = 1.9;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const LIMITS = { x: [-72, 392], y: [2.2, 46], z: [-322, 92] } as const;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * Turns the camera state into a pose. A move blends from wherever the camera is now toward a
 * destination that is worked out again on every frame, so an interrupted move never jumps.
 */
export class Director {
  readonly pose = newPose();
  readonly roam = { p: new Vector3(), yaw: 0, pitch: 0 };
  /** Where the camera is going. The city starts to load there before it arrives. */
  readonly dest = newPose(); private from = newPose(); private k = 1; private state: CameraState = { mode: "path" }; private started = false; private smooth = 0;
  constructor(private readonly find: Lookup, private readonly send: (e: CameraEvent) => void, public reduced: boolean, private readonly group: () => Group | undefined = () => undefined) {}

  set(next: CameraState) {
    const same = next.mode === this.state.mode && JSON.stringify(next) === JSON.stringify(this.state);
    if (same) return;
    const arrived = (this.state.mode === "flying" && next.mode === "visiting") || (this.state.mode === "returning" && next.mode === this.state.to);
    if (next.mode === "roam" && !arrived) this.enterRoam();
    if (!arrived && next.mode !== "roam") { this.copy(this.pose, this.from); this.k = 0; }
    if (this.state.mode === "returning" && next.mode === "path" && this.k < 1) { this.copy(this.pose, this.from); this.k = 0.35; }
    this.state = next;
  }
  private copy(a: Pose, b: Pose) { b.position.copy(a.position); b.target.copy(a.target); b.fov = a.fov; }
  private enterRoam() {
    const d = this.pose.target.clone().sub(this.pose.position).normalize();
    this.roam.p.copy(this.pose.position); this.roam.yaw = Math.atan2(d.x, d.z); this.roam.pitch = Math.asin(clamp(d.y, -0.9, 0.9)); this.k = 1;
  }
  look(dx: number, dy: number) { this.roam.yaw -= dx; this.roam.pitch = clamp(this.roam.pitch - dy, -1.1, 0.9); }
  walk(forward: number, side: number, rise = 0) {
    const s = Math.sin(this.roam.yaw), c = Math.cos(this.roam.yaw), p = this.roam.p;
    p.set(clamp(p.x + s * forward - c * side, ...LIMITS.x), clamp(p.y + Math.sin(this.roam.pitch) * forward * 0.7 + rise, ...LIMITS.y), clamp(p.z + c * forward + s * side, ...LIMITS.z));
  }
  private roamPose(out: Pose, aspect: number) {
    const { p, yaw, pitch } = this.roam, c = Math.cos(pitch);
    out.position.copy(p); out.target.set(p.x + Math.sin(yaw) * c * 20, p.y + Math.sin(pitch) * 20, p.z + Math.cos(yaw) * c * 20); out.fov = lens(48, aspect);
  }
  private visitPose(id: string, out: Pose, aspect: number): boolean {
    if (id === "group") {
      const g = this.group(); if (!g) { this.home("path", out, aspect); return true; }
      const wide = aspect > 1.05, at = OVERLOOK[g.district], dx = g.x - at[0], dz = g.z - at[2], d = Math.hypot(dx, dz) || 1;
      // Aim past the group, so it sits in the part of the picture that the text leaves free.
      out.position.set(...at); out.target.set(g.x + (wide ? (-dz / d) * d * 0.2 : 0), g.y - (wide ? 0 : d * 0.22), g.z + (wide ? (dx / d) * d * 0.2 : 0)); out.fov = lens(50, aspect); return true;
    }
    const l = this.find(id); if (!l) return false;
    let [vx, vz] = VIEW[l.spot] ?? [0, 1];
    if (l.spot === "stalls" || l.spot === "balconies") vz = l.inward; else if (l.spot === "workshops") { vx = l.inward; vz = 0.45; }
    const n = Math.hypot(vx, vz) || 1; vx /= n; vz /= n;
    const wide = aspect > 1.05, back = wide ? 3.5 : 4.6, side = wide ? 0.95 : 0;
    // Look past the lantern so it sits left of centre on a wide screen, and high on a tall one.
    out.position.set(l.x + vx * back, l.y - 0.35, l.z + vz * back);
    out.target.set(l.x + vz * side, l.y - (wide ? 0.42 : 1.95), l.z - vx * side); out.fov = lens(38, aspect);
    return true;
  }
  private home(to: "path" | "roam", out: Pose, aspect: number) {
    if (to === "roam") { this.roamPose(out, aspect); return; }
    const last = STOPS.length - 1;
    poseAt(this.reduced ? Math.round(this.smooth * last) / last : this.smooth, aspect, out);
  }
  /** Returns true while the camera is moving. */
  update(dt: number, progress: number, aspect: number): boolean {
    const gap = progress - this.smooth; if (!this.started || this.reduced || Math.abs(gap) < 1e-5) this.smooth = progress; else this.smooth += gap * (1 - Math.exp(-dt * 9));
    this.started = true;
    const s = this.state;
    if (s.mode === "flying" || s.mode === "visiting") { const id = s.mode === "flying" ? s.to : s.id; if (!this.visitPose(id, this.dest, aspect)) { this.send({ type: "LEAVE" }); return true; } }
    else this.home(s.mode === "returning" ? s.to : s.mode, this.dest, aspect);
    if (this.k < 1) {
      this.k = this.reduced ? 1 : Math.min(1, this.k + dt / MOVE_SECONDS);
      const e = ease(this.k), far = this.from.position.distanceTo(this.dest.position);
      this.pose.position.lerpVectors(this.from.position, this.dest.position, e); this.pose.position.y += Math.sin(e * Math.PI) * Math.min(7, far * 0.09);
      this.pose.target.lerpVectors(this.from.target, this.dest.target, e); this.pose.fov = this.from.fov + (this.dest.fov - this.from.fov) * e;
      if (this.k === 1 && (s.mode === "flying" || s.mode === "returning")) this.send({ type: "ARRIVED" });
      return true;
    }
    this.copy(this.dest, this.pose);
    return Math.abs(gap) > 1e-5;
  }
}
