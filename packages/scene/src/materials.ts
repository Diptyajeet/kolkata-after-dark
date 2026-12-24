import { AdditiveBlending, BackSide, DoubleSide, MeshBasicNodeMaterial } from "three/webgpu";
import {
  abs, attribute, cameraPosition, cameraWorldMatrix, clamp, dot, exp, float, floor, Fn, fract, If, instancedBufferAttribute, length, Loop, max, min, mix, mod,
  mx_noise_float, normalize, positionGeometry, positionLocal, positionWorld, pow, reflect, reflector, sin, smoothstep, step, uv, varying, vec2, vec3, vec4,
} from "three/tsl";
import type { InstancedBufferAttribute } from "three/webgpu";
import type { Tier } from "@kad/shared";
import { LIGHTS, world } from "./world";

/* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not describe swizzles and chained maths well */
type N = any;

const hash2 = (p: N): N => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));
const hash22 = (p: N): N => fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))).mul(43758.5453));

/** Sky colour in a direction. Fog uses it too, so far shapes melt into the sky behind them. */
export const skyColor = /*@__PURE__*/ Fn(([dir]: N) => {
  const h = clamp(dir.y, 0, 1);
  const base = mix(world.skyLow, world.skyTop, pow(h, 0.42));
  // The city's own light on low cloud, strongest toward the bridge.
  const toward = clamp(dot(normalize(dir.xz.add(vec2(0.0001))), normalize(vec2(-0.32, -1))), 0, 1);
  const g = exp(h.mul(-7)).mul(pow(toward, 3).mul(0.75).add(0.12));
  return mix(base, world.glow, g.mul(0.8));
}) as unknown as (dir: N) => N;

export const fogged = (color: N, amount: N = float(1)): N => {
  const v = positionWorld.sub(cameraPosition);
  const d = length(v);
  const low = exp(max(positionWorld.y, 0).mul(-0.045));
  const density = world.mist.mul(0.0062).mul(low.mul(0.85).add(0.3));
  const f = float(1).sub(exp(d.mul(density).negate())).mul(amount);
  const dir = normalize(v);
  return mix(color, skyColor(vec3(dir.x, max(dir.y, 0.02), dir.z)).mul(0.92), clamp(f, 0, 0.97));
};

/** Rings from raindrops as a normal offset. Each cell holds one drop that restarts at a new place. */
const rings = Fn(([p, t]: N) => {
  const out = vec2(0).toVar();
  for (const [scale, shift] of [[1.1, 0], [1.9, 7.3]] as const) {
    const q = p.mul(scale).add(shift);
    const cell = floor(q);
    const rand = hash2(cell);
    const clock = t.mul(0.75).add(rand);
    const age = fract(clock);
    const centre = hash22(cell.add(floor(clock).mul(3.7))).mul(0.5).add(0.25);
    const v = fract(q).sub(centre);
    const r = length(v);
    const edge = r.sub(age.mul(0.5));
    const wave = sin(edge.mul(46)).mul(exp(abs(edge).mul(-24))).mul(float(1).sub(age)).mul(smoothstep(0.5, 0.36, r));
    out.addAssign(v.div(max(r, 0.02)).mul(wave));
  }
  return out;
}) as unknown as (p: N, t: N) => N;

const swell = Fn(([p, t]: N) => {
  const n: N = vec2(0).toVar();
  const waves: [number, number, number, number][] = [[0.21, 0.98, 0.55, 0.5], [-0.5, 0.86, 0.93, 0.36], [0.72, 0.69, 1.7, 0.27], [-0.2, 0.97, 3.1, 0.24], [0.9, 0.42, 4.3, 0.17], [-0.77, 0.63, 6.4, 0.12]];
  for (const [x, z, f, a] of waves) n.addAssign(vec2(x, z).mul(sin(dot(p, vec2(x, z)).mul(f).add(t.mul(Math.sqrt(f) * 1.35)).add(f * 9)).mul(a)));
  return n;
}) as unknown as (p: N, t: N) => N;

/**
 * Light streaks on wet surfaces. The reflected eye ray is compared with the direction to each lamp:
 * strictly from side to side, loosely up and down. That gives the long columns seen on real rippled water.
 */
const streaks = Fn(([origin, ray, side, tall]: N) => {
  const sum = vec3(0).toVar();
  const flat = normalize(ray.xz);
  Loop({ start: 0, end: LIGHTS }, ({ i }: N) => {
    const l = (world.lightPos as N).element(i).toVar();
    If(l.w.greaterThan(0), () => {
      const to = l.xyz.sub(origin);
      const dist = length(to);
      const d = to.div(dist);
      const h = normalize(d.xz.add(vec2(0.0001)));
      const az = flat.x.mul(h.y).sub(flat.y.mul(h.x)).mul(side).mul(dist.mul(0.012).add(1));
      const el = ray.y.sub(d.y).mul(tall);
      const ahead = step(0, dot(flat, h));
      sum.addAssign((world.lightCol as N).element(i).mul(exp(az.mul(az).add(el.mul(el)).negate())).mul(ahead).mul(l.w).mul(float(1).div(dist.mul(0.016).add(1))));
    });
  });
  return sum.mul(world.lamps);
}) as unknown as (o: N, r: N, side: N, tall: N) => N;

/** Painted paper: ambient sky, baked lamp light, lit windows. */
export function paperMaterial(tier: Tier, o: { wet?: boolean; mirror?: boolean } = {}) {
  const m = new MeshBasicNodeMaterial();
  const albedo: N = attribute("albedo", "vec3"), baked: N = attribute("baked", "vec3"), glow: N = attribute("glow", "vec2"), n: N = attribute("normal", "vec3");
  const p: N = positionWorld;
  let base = albedo;
  if (tier !== "low") {
    const stain = mx_noise_float(p.mul(vec3(0.55, 0.22, 0.55)));
    const grain = hash2(floor(p.xz.add(p.y).mul(26)));
    base = albedo.mul(stain.mul(0.28).add(0.94)).mul(grain.mul(0.1).add(0.95));
  }
  const skyFacing = n.y.mul(0.3).add(0.74).add(n.z.mul(0.14)).sub(n.x.mul(0.1));
  let color: N = base.mul(world.ambient.mul(skyFacing).add(baked.mul(world.lamps)));
  const on = step(glow.y, world.windows.mul(0.98).add(0.001));
  const always = step(1.5, glow.x);
  const lit = mix(on, float(1), always);
  color = color.add(albedo.mul(glow.x).mul(lit).mul(mix(world.windows.mul(0.5).add(0.5), world.lamps, always)));

  if (o.wet) {
    const v: N = normalize(p.sub(cameraPosition));
    const puddle = tier === "low" ? float(0.4) : smoothstep(-0.12, 0.34, mx_noise_float(p.mul(vec3(0.34, 1, 0.21))));
    const r = tier === "low" ? vec2(0) : rings(p.xz.mul(1.6), world.time).mul(world.rain).mul(0.1).mul(puddle);
    const bump = vec2(mx_noise_float(p.mul(5.3)), mx_noise_float(p.mul(5.3).add(19)));
    const rough = bump.mul(mix(float(0.12), float(0.012), puddle)).mul(float(1).div(length(p.sub(cameraPosition)).mul(0.05).add(1)));
    const wetN: N = normalize(vec3(r.x.add(rough.x), 1, r.y.add(rough.y)));
    const ray: N = reflect(v, wetN);
    const flat = clamp(n.y, 0, 1);
    const fres = pow(float(1).sub(clamp(dot(v.negate(), wetN), 0, 1)), 3.2).mul(0.85).add(0.05);
    const wet = mix(float(0.32), float(1), puddle).mul(flat).mul(world.rain.mul(0.6).add(0.4));
    color = color.mul(mix(float(1), float(0.62), wet));
    color = color.add(skyColor(vec3(ray.x, abs(ray.y), ray.z)).mul(fres).mul(wet));
    if (tier !== "low") color = color.add(streaks(p, ray, float(15), float(3.6)).mul(wet).mul(fres.add(0.12)).mul(1.1));
  }
  if (o.mirror) {
    // The reflected copy breaks into strips, wider toward the viewer.
    const s = swell(p.xz.mul(0.5).add(vec2(0, p.y.mul(1.3))), world.time);
    m.transparent = true; m.depthWrite = false; m.side = BackSide;
    m.opacityNode = clamp(s.y.mul(0.55).add(0.55), 0, 1).mul(0.62).mul(exp(p.y.mul(0.021)));
  }
  m.colorNode = fogged(color);
  m.fog = false;
  return m;
}

export function waterMaterial(tier: Tier) {
  const m = new MeshBasicNodeMaterial();
  const p: N = positionWorld;
  const toEye = cameraPosition.sub(p);
  const dist = length(toEye);
  const v: N = toEye.div(dist).negate();
  const calm = float(1).div(dist.mul(0.012).add(1));
  let slope: N = swell(p.xz, world.time).mul(0.062);
  if (tier !== "low") slope = slope.add(rings(p.xz, world.time).mul(world.rain).mul(0.19).mul(exp(dist.mul(-0.022))));
  const n: N = normalize(vec3(slope.x.mul(calm), 1, slope.y.mul(calm)));
  const ray: N = reflect(v, n);
  const fres = pow(float(1).sub(clamp(dot(v.negate(), n), 0, 1)), 4).mul(0.9).add(0.06);
  const deep = world.fog.mul(0.16).add(world.skyTop.mul(0.25));
  let mirror: N = skyColor(vec3(ray.x, abs(ray.y).add(0.015), ray.z));
  let target = null;
  if (tier === "high") {
    const r: N = reflector({ resolutionScale: 0.5 });
    r.target.rotateX(-Math.PI / 2);
    r.uvNode = (r.uvNode as N).add(vec2(slope.x.mul(0.35), slope.y.mul(1.15)).mul(calm));
    mirror = mix(mirror, (r as N).rgb, 0.9);
    target = r.target;
  }
  let color: N = mix(deep, mirror, clamp(fres, 0, 1));
  color = color.add(streaks(p, ray, float(tier === "low" ? 18 : 32), float(5.2)).mul(clamp(fres.mul(1.4).add(0.16), 0, 1)).mul(tier === "high" ? 1.15 : 1.35));
  m.colorNode = fogged(color, float(0.85));
  m.fog = false;
  return { material: m, target };
}

export function skyMaterial(tier: Tier) {
  const m = new MeshBasicNodeMaterial();
  const dir: N = normalize(positionLocal);
  let c: N = skyColor(dir);
  if (tier !== "low") {
    const q = dir.xz.div(dir.y.add(0.16));
    const cloud = mx_noise_float(vec3(q.mul(1.1).add(vec2(world.time.mul(0.006), 0)), 1.7)).add(mx_noise_float(vec3(q.mul(2.7), world.time.mul(0.01))).mul(0.5));
    c = c.mul(smoothstep(-0.7, 0.9, cloud).mul(0.55).mul(smoothstep(0.02, 0.35, dir.y)).add(0.8));
    const sq = dir.xz.div(dir.y.add(0.4)).mul(120), g = floor(sq);
    c = c.add(step(0.9955, hash2(g)).mul(smoothstep(0.16, 0.04, length(fract(sq).sub(0.5)))).mul(world.stars).mul(smoothstep(0.15, 0.6, dir.y)).mul(0.6));
  }
  m.colorNode = c; m.side = BackSide; m.depthWrite = false; m.fog = false;
  return m;
}

const right: N = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz;
const up: N = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz;
const flicker = (phase: N): N => sin(world.time.mul(2.1).add(phase.mul(40))).mul(0.06).add(sin(world.time.mul(5.7).add(phase.mul(91))).mul(0.04)).add(sin(world.time.mul(0.6).add(phase.mul(17))).mul(0.07)).add(0.9);

/** Soft round light. `data` is size, phase, strength. */
export function haloMaterial(pos: InstancedBufferAttribute, data: InstancedBufferAttribute, color: InstancedBufferAttribute) {
  const m = new MeshBasicNodeMaterial();
  const at: N = instancedBufferAttribute(pos), d: N = instancedBufferAttribute(data), c: N = instancedBufferAttribute(color);
  // Far lights keep a minimum size on screen, so they become points instead of vanishing.
  const dist = length(at.sub(cameraPosition));
  const size = max(d.x, dist.mul(0.006));
  // Drawn a little nearer than it is, so a railing beside a lantern does not cut its glow in half.
  const toward = cameraPosition.sub(at).div(max(dist, 0.01)).mul(min(dist.mul(0.1), 1.6));
  m.positionNode = at.add(toward).add(right.mul(positionGeometry.x).mul(size)).add(up.mul(positionGeometry.y).mul(size));
  const r = length((uv() as N).sub(0.5)).mul(2);
  const glow = pow(clamp(float(1).sub(r), 0, 1), 2.6).mul(0.5).add(pow(clamp(float(1).sub(r.mul(3.2)), 0, 1), 2).mul(0.5));
  const fade = varying(exp(dist.mul(world.mist).mul(-0.0045)).mul(flicker(d.y)).mul(d.z).mul(smoothstep(0.5, 16, dist).mul(0.8).add(0.2)));
  m.colorNode = (varying(c) as N).mul(glow).mul(fade).mul(varying(world.lamps.mul(0.75).add(0.25)));
  m.blending = AdditiveBlending; m.transparent = true; m.depthWrite = false; m.fog = false;
  return m;
}

/** Paper lantern. `state` is phase, brightness, birth time. */
export function lanternMaterial(pos: InstancedBufferAttribute, state: InstancedBufferAttribute, tint: InstancedBufferAttribute) {
  const m = new MeshBasicNodeMaterial();
  const at: N = instancedBufferAttribute(pos), s: N = instancedBufferAttribute(state), c: N = instancedBufferAttribute(tint);
  const swing = sin(world.time.mul(0.9).add(s.x.mul(30))).mul(0.055);
  const g: N = positionGeometry;
  const grow = clamp(s.y.mul(2), 0.55, 1);
  m.positionNode = vec3(g.x.add(g.y.mul(swing)), g.y, g.z.add(g.y.mul(swing).mul(0.6))).mul(grow).add(at);
  const h = clamp(g.y.div(0.92).add(1), 0, 1); // 0 at the foot, 1 at the top
  const view = normalize(cameraPosition.sub(positionWorld));
  const facing = clamp(dot(attribute("normal", "vec3") as N, view), 0, 1);
  const rib = smoothstep(0.0, 0.35, abs(fract(h.mul(7)).sub(0.5)));
  const frame = attribute("frame", "float") as N;
  const flame = exp(h.sub(0.36).mul(h.sub(0.36)).mul(-9));
  const paper = (varying(c) as N).mul(flame.mul(facing.mul(0.85).add(0.4)).mul(2.1).add(0.16)).mul(rib.mul(0.3).add(0.75));
  const hot = vec3(1, 0.82, 0.5).mul(pow(facing, 3)).mul(flame).mul(0.8);
  const lit = paper.add(hot).mul(varying(flicker(s.x))).mul(varying(s.y));
  m.colorNode = fogged(mix(lit, vec3(0.05, 0.028, 0.016), frame), float(0.55));
  m.fog = false;
  return m;
}

/** Rain falls in a box that moves with the camera. Drops near a lamp catch its colour. */
export function rainMaterial(seed: InstancedBufferAttribute) {
  const m = new MeshBasicNodeMaterial();
  const s: N = instancedBufferAttribute(seed);
  const box: N = vec3(56, 30, 56);
  const speed = s.y.mul(7).add(19);
  const drift: N = vec3(world.time.mul(1.6), (world.time as N).mul(speed).negate(), world.time.mul(0.5));
  const centre: N = mod(s.mul(box).add(drift).sub(cameraPosition), box).sub(box.mul(0.5)).add(cameraPosition);
  const width = float(0.011), long: N = s.x.mul(0.5).add(0.55);
  const g: N = positionGeometry;
  m.positionNode = centre.add(right.mul(g.x.mul(width))).add(vec3(-0.07, 1, -0.02).mul(g.y.mul(long)));
  const lamp = vec3(0).toVar();
  const light: N = Fn(() => {
    lamp.assign(vec3(0));
    Loop({ start: 0, end: LIGHTS }, ({ i }: N) => {
      const l = (world.lightPos as N).element(i);
      const d = length(l.xyz.sub(centre));
      lamp.addAssign((world.lightCol as N).element(i).mul(l.w).mul(exp(d.mul(-0.26))));
    });
    return lamp;
  })();
  const near = smoothstep(3.5, 9, length(centre.sub(cameraPosition)));
  const show = step(s.z, world.rain);
  m.colorNode = (varying as N)((world.ambient as N).mul(0.55).add(light.mul(world.lamps).mul(0.55)).mul(near).mul(show));
  m.opacityNode = float(1).sub(abs((uv() as N).y.sub(0.5)).mul(2)).mul(0.42);
  m.blending = AdditiveBlending; m.transparent = true; m.depthWrite = false; m.side = DoubleSide; m.fog = false;
  return m;
}

/** A bank of mist: a wide card whose edges and foot fade out, so it never cuts a hard line. */
export function mistMaterial(strength: number, seed: number) {
  const m = new MeshBasicNodeMaterial();
  const u: N = uv(), p: N = positionWorld;
  const drift = vec2(world.time.mul(0.012), world.time.mul(0.004));
  const n = mx_noise_float(vec3(p.x.mul(0.018).add(drift.x.mul(3)), p.y.mul(0.07), seed)).mul(0.6).add(mx_noise_float(vec3(p.x.mul(0.055).sub(drift.x.mul(5)), p.y.mul(0.13).add(drift.y), seed + 4)).mul(0.4));
  const shape = smoothstep(0, 0.22, u.x).mul(smoothstep(1, 0.78, u.x)).mul(smoothstep(0, 0.12, u.y)).mul(pow(clamp(float(1).sub(u.y), 0, 1), 1.4));
  const v = p.sub(cameraPosition);
  const near = smoothstep(10, 45, length(v));
  const dir: N = normalize(v);
  m.colorNode = skyColor(vec3(dir.x, 0.03, dir.z)).mul(1.08);
  m.opacityNode = clamp(shape.mul(n.add(0.55)).mul(near).mul(world.mist).mul(strength).mul(0.8), 0, 0.7);
  m.transparent = true; m.depthWrite = false; m.fog = false; m.side = DoubleSide;
  return m;
}

/** Thread of light between lanterns. */
export function threadMaterial() {
  const m = new MeshBasicNodeMaterial();
  const along: N = (uv() as N).x;
  const run: N = smoothstep(0.06, 0, abs(fract(along.sub(world.time.mul(0.12))).sub(0.5)));
  const edge = float(1).sub(abs((uv() as N).y.sub(0.5)).mul(2));
  m.colorNode = vec3(1, 0.62, 0.26).mul(run.mul(1.2).add(0.42)).mul(edge);
  m.blending = AdditiveBlending; m.transparent = true; m.depthWrite = false; m.side = DoubleSide; m.fog = false;
  return m;
}
