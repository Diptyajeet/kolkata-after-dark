import { CatmullRomCurve3, Vector3 } from "three/webgpu";

/** Authored camera stops: where it is, what it looks at, lens (vertical degrees). */
type Stop = { p: [number, number, number]; t: [number, number, number]; fov: number; name?: string; /** Extra height half way to the next stop, to pass over the roofs. */ over?: number; /** What to look at on a screen that is taller than wide. */ tall?: [number, number, number] };
export const STOPS: readonly Stop[] = [
  { p: [-6, 3.2, 46], t: [-16, 15, -150], fov: 36, name: "river" },
  { p: [6, 21, 22], t: [-26, 22, -150], fov: 40, name: "rise" },
  { p: [49.6, 5.3, 9], t: [13, 14.6, -110], fov: 41, name: "ghat" },
  { p: [56.6, 7.05, -4.6], t: [59.4, 6.95, -15.5], fov: 40, name: "tea" },
  { p: [43.2, 5.4, -25], t: [48.6, 7.4, -47], fov: 44, name: "pavilion" },
  { p: [27, 3.6, -20], t: [12, 7.4, -84], fov: 42, name: "boats" },
  { p: [-2, 3.6, -104], t: [-24, 26, -150], fov: 56, name: "under", over: 23 },
  { p: [267.5, 7.1, 42.2], t: [300, 8.5, 39.2], fov: 43, name: "college" },
  { p: [300.4, 6.8, 44.6], t: [313.2, 7.9, 42], tall: [311, 7.2, 40.3], fov: 46, name: "tram", over: 27 },
  { p: [302.2, 7.1, -188], t: [299, 8, -206], fov: 50, name: "lane" },
  { p: [300, 7.4, -228], t: [300, 12.6, -267], fov: 50, name: "pandal" },
  { p: [289, 27, -214], t: [303, 14, -300], fov: 50, name: "dawn" },
];

const curve = (get: (s: Stop) => [number, number, number]) => new CatmullRomCurve3(STOPS.map((s) => new Vector3(...get(s))), false, "centripetal");
const positions = curve((s) => s.p), targets = curve((s) => s.t), tallTargets = curve((s) => s.tall ?? s.t);

export type Pose = { position: Vector3; target: Vector3; fov: number };
export const newPose = (): Pose => ({ position: new Vector3(), target: new Vector3(), fov: 40 });

const va = new Vector3(), vb = new Vector3();
/** Pose at progress 0..1. A wide lens is used on tall screens so the subject still fits. */
export function poseAt(progress: number, aspect: number, out: Pose): Pose {
  const u = Math.min(1, Math.max(0, progress)), x = u * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(x)), f = x - i, e = f * f * (3 - 2 * f);
  positions.getPoint((i + e) / (STOPS.length - 1), out.position); (aspect < 1 ? tallTargets : targets).getPoint((i + e) / (STOPS.length - 1), out.target);
  const a = STOPS[i]!, b = STOPS[i + 1]!;
  if (a.over) {
    // A long way over the roofs: rise early, turn from one view to the next, and always look ahead rather than down.
    out.position.lerpVectors(va.set(...a.p), vb.set(...b.p), e); out.position.y += Math.pow(Math.sin(e * Math.PI), 0.45) * a.over;
    // Come in along the street instead of across its houses.
    const q = Math.min(1, e * 1.45); out.position.z = a.p[2] + (b.p[2] - a.p[2]) * (Math.abs(b.p[0] - a.p[0]) > 100 ? q * q * (3 - 2 * q) : e);
    const tall = aspect < 1; va.set(...((tall && a.tall) || a.t)).sub(vb.set(...a.p)); const h0 = Math.atan2(va.x, va.z), p0 = Math.atan2(va.y, Math.hypot(va.x, va.z));
    va.set(...((tall && b.tall) || b.t)).sub(vb.set(...b.p)); const h1 = Math.atan2(va.x, va.z), p1 = Math.atan2(va.y, Math.hypot(va.x, va.z));
    const turn = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)), k = Math.min(1, e * 1.5), heading = h0 + turn * k * k * (3 - 2 * k), pitch = p0 + (p1 - p0) * e - Math.sin(e * Math.PI) * 0.2;
    out.target.set(out.position.x + Math.sin(heading) * Math.cos(pitch) * 30, out.position.y + Math.sin(pitch) * 30, out.position.z + Math.cos(heading) * Math.cos(pitch) * 30);
  }
  out.fov = lens(STOPS[i]!.fov + (STOPS[i + 1]!.fov - STOPS[i]!.fov) * e, aspect);
  return out;
}
export const lens = (fov: number, aspect: number) => (aspect >= 1.2 ? fov : Math.min(64, fov * (1 + (1.2 - aspect) * 0.62)));
export const progressOf = (name: string) => Math.max(0, STOPS.findIndex((s) => s.name === name)) / (STOPS.length - 1);
