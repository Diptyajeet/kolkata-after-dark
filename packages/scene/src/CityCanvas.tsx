"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { adjustTier, ANCHOR_BY_ID, sampleDay, TIERS, wrapHour, type Anchor, type CameraEvent, type CameraState, type DayState, type DistrictId, type Lantern, type Tier } from "@kad/shared";
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { ACESFilmicToneMapping, Group, PerspectiveCamera, Raycaster, RenderPipeline, Vector2, Vector3, WebGPURenderer, type Mesh } from "three/webgpu";
import { pass } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { Director } from "./director";
import { Boats, threadMesh, type Boat } from "./extras";
import { LanternField } from "./lanterns";
import { buildAir, Streamer } from "./stage";
import { applyDay, chooseLights, world } from "./world";

declare global {
  /** Set by the scripts in /scripts to read renderer numbers. */
  interface Window { __kadMeasure?: boolean; __kad?: { drawCalls: number; triangles: number; geometries: number; textures: number; backend: string; districts: number } }
}
export type { Boat };
/** Values that change on every frame. They live outside React, so scrolling never re-renders it. */
export type CityLive = { progress: number; hour: number; rain: number | null; boats: readonly Boat[]; freeze?: number };
export type FrameInfo = { x: number; y: number; z: number; fx: number; fz: number; day: DayState };
export type CityProps = {
  tier: Exclude<Tier, "still">; reduced: boolean; live: RefObject<CityLive>; camera: CameraState; lanterns: readonly Lantern[]; arriving: ReadonlySet<string>;
  emphasis: ReadonlySet<string> | null; threads: readonly (readonly string[])[]; placing: { free: readonly Anchor[]; chosen: string | null } | null; label: RefObject<HTMLElement | null>;
  forceWebGL?: boolean; paused: boolean;
  onCamera(e: CameraEvent): void; onPick(id: string): void; onPickAnchor(id: string): void; onHover(id: string | null): void; onReady(): void; onTier(t: Tier): void; onLost(): void; /** The browser never answered when asked for the graphics chip. */ onStuck(): void; onFrame?(f: FrameInfo): void;
};

function Scene(props: CityProps) {
  const { tier, reduced, camera: state, lanterns, arriving, emphasis, threads, placing } = props;
  const { scene, camera, gl, size, invalidate } = useThree();
  const p = useRef(props);
  useLayoutEffect(() => { p.current = props; });

  const kit = useMemo(() => {
    const root = new Group(), streamer = new Streamer(tier, (d) => root.add(d.group), () => invalidate());
    const field = new LanternField(TIERS[tier].nearLanterns, 6200, () => streamer.lamps), free = new LanternField(160, 400, () => []);
    const director = new Director((id) => {
      const l = field.get(id) ?? free.get(id), a = ANCHOR_BY_ID.get(l && "anchorId" in l ? String(l.anchorId) : id);
      return l && a ? { x: l.x, y: l.y, z: l.z, spot: a.spot, inward: a.spot === "workshops" ? -Math.sign(l.x - 300) : -Math.sign(l.z - 40) } : undefined;
    }, (e) => p.current.onCamera(e), false, () => {
      // The district that holds most of the lit lanterns, and the middle of those lanterns.
      const by = new Map<DistrictId, Lantern[]>(), lit = p.current.emphasis; if (!lit) return undefined;
      for (const l of p.current.lanterns) if (lit.has(l.id)) { const id = ANCHOR_BY_ID.get(l.anchorId)!.district; by.set(id, [...(by.get(id) ?? []), l]); }
      const best = [...by].sort((a, b) => b[1].length - a[1].length)[0]; if (!best) return undefined;
      const [district, ls] = best, mean = (k: "x" | "y" | "z") => ls.reduce((s, l) => s + l[k], 0) / ls.length; return { district, x: mean("x"), y: mean("y"), z: mean("z") };
    });
    return { root, streamer, field, free, director, air: buildAir(tier), boats: new Boats(), thread: new Group(), hour: NaN, fresh: false };
  }, [tier, invalidate]);

  useEffect(() => {
    kit.root.add(kit.air.group, kit.field.group, kit.free.group, kit.boats.mesh, kit.thread); scene.add(kit.root);
    return () => { kit.streamer.dispose(); kit.air.dispose(); kit.field.dispose(); kit.free.dispose(); kit.boats.dispose(); kit.root.removeFromParent(); };
  }, [kit, scene]);
  useEffect(() => { kit.director.reduced = reduced; kit.field.setReducedMotion(reduced); kit.air.rain.visible = !reduced; invalidate(); }, [kit, reduced, invalidate]);
  useEffect(() => { kit.field.set(lanterns, arriving); invalidate(); }, [kit, lanterns, arriving, invalidate]);
  useEffect(() => { kit.field.emphasise(placing ? new Set() : emphasis); invalidate(); }, [kit, emphasis, placing, lanterns, invalidate]);
  useEffect(() => { kit.director.set(state); invalidate(); }, [kit, state, invalidate]);
  useEffect(() => {
    kit.free.set((placing?.free ?? []).map((a) => ({ id: a.id, anchorId: a.id, x: a.x, y: a.y, z: a.z, title: "", kind: "text", sample: false })));
    kit.free.emphasise(placing?.chosen ? new Set([placing.chosen]) : null); invalidate();
  }, [kit, placing, invalidate]);
  useEffect(() => {
    const made: Mesh[] = [];
    for (const ids of threads) { const m = threadMesh(ids.flatMap((id) => { const l = kit.field.get(id); return l ? [[l.x, l.y, l.z] as [number, number, number]] : []; })); if (m) { made.push(m); kit.thread.add(m); } }
    invalidate();
    return () => made.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); });
  }, [kit, threads, lanterns, invalidate]);

  const pipeline = useMemo(() => {
    if (!TIERS[tier].post) return null;
    const r = new RenderPipeline(gl as unknown as WebGPURenderer), colour = pass(scene, camera).getTextureNode("output");
    r.outputNode = colour.add(bloom(colour, 0.32, 0.55, 0.72)); return r;
  }, [tier, gl, scene, camera]);
  useEffect(() => () => pipeline?.dispose(), [pipeline]);

  /* Pointer and keyboard */
  const hover = useRef<{ x: number; y: number; id: string | null; check: boolean }>({ x: -1, y: -1, id: null, check: false });
  const keys = useRef(new Set<string>());
  const pickAt = useMemo(() => { const ray = new Raycaster(), v = new Vector2(); return (cx: number, cy: number, wide: number) => {
    const b = (gl.domElement as HTMLCanvasElement).getBoundingClientRect(); v.set(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1); ray.setFromCamera(v, camera);
    // The body of a lantern hangs below its anchor.
    ray.ray.origin.y += 0.5; return (p.current.placing ? kit.free : kit.field).pick(ray.ray, wide);
  }; }, [gl, camera, kit]);
  useEffect(() => {
    const el = gl.domElement as HTMLCanvasElement, touches = new Map<number, { x: number; y: number }>(); let start: { x: number; y: number } | null = null, spread = 0;
    const roaming = () => p.current.camera.mode === "roam";
    const down = (e: PointerEvent) => { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); start = touches.size === 1 ? { x: e.clientX, y: e.clientY } : null; spread = 0; if (roaming()) el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse") Object.assign(hover.current, { x: e.clientX, y: e.clientY, check: true });
      const t = touches.get(e.pointerId);
      if (t && roaming()) {
        const dx = e.clientX - t.x, dy = e.clientY - t.y; touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (touches.size === 1) kit.director.look(-dx * 0.0032, -dy * 0.0026);
        else { const [a, b] = [...touches.values()], d = Math.hypot(a!.x - b!.x, a!.y - b!.y); if (spread) kit.director.walk((d - spread) * 0.06, 0); spread = d; }
      }
      invalidate();
    };
    const up = (e: PointerEvent) => {
      touches.delete(e.pointerId); spread = 0;
      if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 7) return; start = null;
      const id = pickAt(e.clientX, e.clientY, e.pointerType === "mouse" ? 0.5 : 0.85); if (id) (p.current.placing ? p.current.onPickAnchor : p.current.onPick)(id);
    };
    const cancel = (e: PointerEvent) => { touches.delete(e.pointerId); start = null; };
    const leave = () => { Object.assign(hover.current, { x: -1, check: true }); invalidate(); };
    const wheel = (e: WheelEvent) => { if (!roaming()) return; e.preventDefault(); kit.director.walk(-e.deltaY * 0.022, 0); invalidate(); };
    const key = (e: KeyboardEvent) => {
      if (!roaming() || (e.target as HTMLElement).closest("input,textarea,select,[role=slider],[role=dialog]")) return;
      if (!/^(Arrow|[wasdqe]$)/i.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); if (e.type === "keydown") keys.current.add(e.key.toLowerCase()); else keys.current.delete(e.key.toLowerCase()); invalidate();
    };
    const blur = () => keys.current.clear();
    const on: [EventTarget, string, EventListener, AddEventListenerOptions?][] = [[el, "pointerdown", down as EventListener], [el, "pointermove", move as EventListener], [el, "pointerup", up as EventListener], [el, "pointercancel", cancel as EventListener], [el, "pointerleave", leave], [el, "wheel", wheel as EventListener, { passive: false }], [window, "keydown", key as EventListener], [window, "keyup", key as EventListener], [window, "blur", blur]];
    for (const [t, n, f, o] of on) t.addEventListener(n, f, o);
    return () => { for (const [t, n, f, o] of on) t.removeEventListener(n, f, o); };
  }, [gl, kit, pickAt, invalidate]);

  const stats = useRef({ frames: 0, times: [] as number[], raises: 1 });
  const tmp = useMemo(() => ({ ahead: new Vector3(), at: new Vector3() }), []);
  useFrame((three, rawDt) => {
    const now = p.current, live = now.live.current, cam = camera as PerspectiveCamera, dt = Math.min(rawDt, 0.1);
    if (live.freeze !== undefined) world.time.value = live.freeze; else if (!now.reduced) world.time.value += dt;
    if (keys.current.size) { const k = keys.current, v = dt * 11; kit.director.walk((Number(k.has("w") || k.has("arrowup")) - Number(k.has("s") || k.has("arrowdown"))) * v, (Number(k.has("d")) - Number(k.has("a"))) * v, (Number(k.has("e")) - Number(k.has("q"))) * v * 0.6); kit.director.look((Number(k.has("arrowright")) - Number(k.has("arrowleft"))) * dt * 1.5, 0); }

    // The hour eases round the clock the short way.
    const gap = wrapHour(live.hour - (Number.isNaN(kit.hour) ? live.hour : kit.hour) + 12) - 12;
    kit.hour = Number.isNaN(kit.hour) || live.freeze !== undefined || now.reduced ? live.hour : wrapHour(kit.hour + gap * (1 - Math.exp(-dt * 4)));
    const day = sampleDay(kit.hour); applyDay(day, live.rain ?? day.rain);

    let moving = kit.director.update(dt, live.progress, size.width / size.height);
    const pose = kit.director.pose; cam.position.copy(pose.position); cam.lookAt(pose.target);
    if (Math.abs(cam.fov - pose.fov) > 0.001 || cam.aspect !== size.width / size.height) { cam.fov = pose.fov; cam.aspect = size.width / size.height; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld(); kit.air.sky.position.copy(cam.position);
    if (kit.streamer.update(cam.position.x, cam.position.z, dt, kit.director.dest.position)) { moving = true; gl.domElement.dataset.built = [...kit.streamer.loaded.keys()].join(" "); }
    if (!kit.streamer.loaded.size) moving = true;
    if (kit.field.update(cam.position.x, cam.position.y, cam.position.z, dt)) moving = true;
    if (kit.free.update(cam.position.x, cam.position.y, cam.position.z, dt)) moving = true;
    tmp.ahead.copy(pose.target).sub(pose.position).normalize();
    chooseLights([...kit.streamer.lamps, ...kit.field.asLamps(cam.position.x, cam.position.z, 14)], cam.position.x, cam.position.z, tmp.ahead.x, tmp.ahead.z);
    kit.boats.update(live.boats, kit.streamer.loaded.get("howrah")?.data.boatTrack, world.time.value, dt);

    const h = hover.current;
    if (h.check || moving) { h.check = false; const id = h.x < 0 || now.camera.mode === "flying" ? null : pickAt(h.x, h.y, 0.5); if (id !== h.id) { h.id = id; now.onHover(id); (gl.domElement as HTMLCanvasElement).style.cursor = id ? "pointer" : now.camera.mode === "roam" ? "grab" : ""; } }
    const label = now.label.current, l = h.id ? kit.field.get(h.id) ?? kit.free.get(h.id) : undefined;
    if (label && l) { tmp.at.set(l.x, l.y + 0.2, l.z).project(cam); label.style.transform = `translate(-50%,-100%) translate(${((tmp.at.x + 1) / 2) * size.width}px,${((1 - tmp.at.y) / 2) * size.height}px)`; }

    if (pipeline) pipeline.render(); else three.gl.render(scene, cam);
    now.onFrame?.({ x: cam.position.x, y: cam.position.y, z: cam.position.z, fx: tmp.ahead.x, fz: tmp.ahead.z, day });
    if (window.__kadMeasure) { const r = three.gl as unknown as WebGPURenderer; window.__kad = { drawCalls: r.info.render.drawCalls, triangles: r.info.render.triangles, geometries: r.info.memory.geometries, textures: r.info.memory.textures, backend: (r as unknown as { backend: { isWebGPUBackend?: boolean } }).backend.isWebGPUBackend ? "WebGPU" : "WebGL 2", districts: kit.streamer.loaded.size }; }
    const s = stats.current;
    if (s.frames < 3 && !(kit.streamer.has(cam.position.x, cam.position.z) && kit.streamer.has(kit.director.dest.position.x, kit.director.dest.position.z))) { if (now.reduced) invalidate(); return; }
    if (++s.frames === 3) now.onReady();
    if (now.reduced) { if (moving || s.frames < 6) invalidate(); return; }
    // The first second includes shader work, so it is not measured.
    if (s.frames > 60 && live.freeze === undefined && rawDt < 0.25) { s.times.push(rawDt * 1000); if (s.times.length >= 120) { const next = adjustTier(tier, s.times, s.raises); s.times = []; if (next !== tier) now.onTier(next); } }
  }, 1);
  return null;
}

const START_LIMIT = 10_000;
export function CityCanvas(props: CityProps) {
  const lost = useRef(props.onLost), stuck = useRef(props.onStuck); useEffect(() => { lost.current = props.onLost; stuck.current = props.onStuck; });
  return (
    <Canvas key={props.tier} dpr={[1, TIERS[props.tier].maxPixelRatio]} camera={{ near: 0.3, far: 1200 }} frameloop={props.paused ? "never" : props.reduced ? "demand" : "always"} aria-hidden
      gl={async (defaults) => {
        const r = new WebGPURenderer({ canvas: defaults.canvas as HTMLCanvasElement, antialias: props.tier !== "low", forceWebGL: props.forceWebGL ?? false });
        r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
        r.onDeviceLost = (info: { reason?: string | null }) => { if (info.reason !== "destroyed") lost.current(); };
        // A busy graphics chip can leave this call without any answer, so it gets a limit. A hidden tab is given more time.
        const watch = setInterval(() => { if (document.hidden) return; clearInterval(watch); stuck.current(); }, START_LIMIT);
        try { await r.init(); } finally { clearInterval(watch); }
        return r as never;
      }}>
      <Scene {...props} />
    </Canvas>
  );
}
