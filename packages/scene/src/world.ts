import { Color, Vector3, Vector4 } from "three/webgpu";
import { uniform, uniformArray } from "three/tsl";
import type { DayState, RGB } from "@kad/shared";
import type { Lamp } from "./paper";

/** Every material reads these. Changing the hour changes one object, not every material. */
export const LIGHTS = 20;
export const world = {
  time: uniform(0),
  skyTop: uniform(new Color()), skyLow: uniform(new Color()), glow: uniform(new Color()), fog: uniform(new Color()), ambient: uniform(new Color()),
  lamps: uniform(1), windows: uniform(1), mist: uniform(0.6), rain: uniform(1), stars: uniform(0),
  /** Lights that show on wet surfaces: xyz and strength, then colour. */
  lightPos: uniformArray(Array.from({ length: LIGHTS }, () => new Vector4(0, -999, 0, 0))),
  lightCol: uniformArray(Array.from({ length: LIGHTS }, () => new Vector3())),
};

const set = (c: Color, v: RGB) => c.setRGB(v[0], v[1], v[2]);
export function applyDay(d: DayState, rain = d.rain) {
  set(world.skyTop.value, d.skyTop); set(world.skyLow.value, d.skyLow); set(world.glow.value, d.glow); set(world.fog.value, d.fog); set(world.ambient.value, d.ambient);
  world.lamps.value = d.lamps; world.windows.value = d.windows; world.mist.value = d.mist; world.rain.value = rain; world.stars.value = d.stars;
}

/**
 * Give the wet surfaces the lights that matter most: near ones, and strong ones ahead of the camera.
 * Lamps that stand close together share one slot, so a row of bridge lamps cannot use them all.
 */
export function chooseLights(lamps: readonly Lamp[], x: number, z: number, fx: number, fz: number) {
  const ranked = lamps.map((l) => {
    const dx = l.p[0] - x, dz = l.p[2] - z, d = Math.hypot(dx, dz) || 1, ahead = (dx * fx + dz * fz) / d;
    return { l, d, s: ahead < -0.2 && d > 12 ? 0 : (l.power * (0.35 + Math.max(0, ahead))) / (1 + (d * d) / 9000) + 2.5 / (1 + (d * d) / 60) };
  }).sort((a, b) => b.s - a.s);
  const best: Lamp[] = [], angles: number[] = [];
  for (const r of ranked) {
    if (best.length === LIGHTS) break;
    const a = Math.atan2(r.l.p[0] - x, r.l.p[2] - z);
    if (r.d > 25 && angles.some((b) => Math.abs(a - b) < 0.035)) continue;
    best.push(r.l); angles.push(a);
  }
  for (let i = 0; i < LIGHTS; i++) {
    const b = best[i], p = world.lightPos.array![i] as Vector4, c = world.lightCol.array![i] as Vector3;
    if (b) { p.set(b.p[0], b.p[1], b.p[2], b.power); c.set(...b.color); } else { p.set(0, -999, 0, 0); c.set(0, 0, 0); }
  }
}
