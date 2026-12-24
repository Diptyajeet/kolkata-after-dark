"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { adjustTier, type Lantern, sampleDay, TIERS, type Tier } from "@kad/shared";
import { useEffect, useMemo, useRef } from "react";
import { ACESFilmicToneMapping, PerspectiveCamera, RenderPipeline, WebGPURenderer } from "three/webgpu";
import { pass } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { LanternField } from "./lanterns";
import { newPose, poseAt } from "./path";
import { buildAir, loadDistrict } from "./stage";
import { applyDay, chooseLights, world } from "./world";

declare global { interface Window { /** Set by scripts/bench-frames.mjs */ __kadMeasure?: boolean; __kad?: { info: { render: Partial<WebGPURenderer["info"]["render"]> }; backend: string } } }

export type CityProps = { tier: Exclude<Tier, "still">; lanterns: readonly Lantern[]; progress: number; hour: number; freeze?: number; forceWebGL?: boolean; onReady?: () => void; onTier?: (t: Tier) => void };


function Scene({ tier, lanterns, progress, hour, freeze, onReady, onTier }: CityProps) {
  const { scene, camera, gl, size } = useThree();
  const live = useRef({ progress, hour, freeze }); useEffect(() => { live.current = { progress, hour, freeze }; });
  const kit = useMemo(() => {
    const air = buildAir(tier), district = loadDistrict("howrah", tier)!;
    const field = new LanternField(TIERS[tier].nearLanterns, 6000, () => district.data.lamps);
    return { air, district, field, pose: newPose() };
  }, [tier]);
  useEffect(() => { kit.field.set(lanterns); }, [kit, lanterns]);
  const pipeline = useMemo(() => {
    if (!TIERS[tier].post) return null;
    const p = new RenderPipeline(gl as unknown as WebGPURenderer), colour = pass(scene, camera).getTextureNode("output");
    p.outputNode = colour.add(bloom(colour, 0.32, 0.55, 0.72));
    return p;
  }, [tier, gl, scene, camera]);
  useEffect(() => {
    scene.add(kit.air.group, kit.district.group, kit.field.group);
    return () => { kit.air.dispose(); kit.district.dispose(); kit.field.group.removeFromParent(); kit.field.dispose(); };
  }, [kit, scene]);
  const stats = useRef({ frames: 0, times: [] as number[], raises: 1 });
  useFrame((state, dt) => {
    const now = live.current, cam = camera as PerspectiveCamera;
    world.time.value = now.freeze ?? world.time.value + Math.min(dt, 0.1);
    applyDay(sampleDay(now.hour));
    poseAt(now.progress, size.width / size.height, kit.pose);
    cam.position.copy(kit.pose.position); cam.lookAt(kit.pose.target);
    if (cam.fov !== kit.pose.fov) { cam.fov = kit.pose.fov; cam.updateProjectionMatrix(); }
    kit.air.sky.position.copy(cam.position);
    kit.field.update(cam.position.x, cam.position.y, cam.position.z, dt);
    const ahead = kit.pose.target.clone().sub(cam.position).normalize();
    chooseLights([...kit.district.data.lamps, ...kit.field.asLamps(cam.position.x, cam.position.z, 14)], cam.position.x, cam.position.z, ahead.x, ahead.z);
    if (pipeline) pipeline.render(); else state.gl.render(scene, cam);
    if (window.__kadMeasure) window.__kad = { info: { render: { ...(state.gl as unknown as WebGPURenderer).info.render } }, backend: (state.gl as unknown as { backend: object }).backend.constructor.name };
    const s = stats.current;
    if (++s.frames === 3) onReady?.();
    if (s.frames > 60) { s.times.push(dt * 1000); if (s.times.length >= 120) { const next = adjustTier(tier, s.times, s.raises); s.times = []; if (next !== tier) onTier?.(next); } }
  }, 1);
  return null;
}

export function CityCanvas(props: CityProps) {
  return (
    <Canvas
      key={props.tier}
      dpr={[1, TIERS[props.tier].maxPixelRatio]}
      camera={{ near: 0.3, far: 1200 }}
      gl={async (defaults) => {
        const r = new WebGPURenderer({ canvas: defaults.canvas as HTMLCanvasElement, antialias: props.tier !== "low", powerPreference: "high-performance", forceWebGL: props.forceWebGL ?? false });
        r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
        await r.init();
        return r as never;
      }}
    >
      <Scene {...props} />
    </Canvas>
  );
}
