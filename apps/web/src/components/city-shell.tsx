"use client";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ANCHORS, journeyHour, kolkataHour, visibleLanterns, type DistrictId, type Lantern, type Tier } from "@kad/shared";
import type { FrameInfo } from "@kad/scene";
import { city, live, useCity, walk } from "@/lib/store";
import { goLive, where } from "@/lib/live";
import { detectTier } from "@/lib/device";
import type { Sound } from "@/lib/sound";
import { Hud } from "./hud";
import { StillCity } from "./still";
import { useT } from "./lang";

const CityCanvas = dynamic(() => import("@kad/scene").then((m) => m.CityCanvas), { ssr: false });
/** If the 3D city fails for any reason, the still pictures take its place and every word stays readable. */
class Guard extends Component<{ onFail(): void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch() { this.props.onFail(); }
  override render() { return this.state.failed ? null : this.props.children; }
}
export type Initial = { id: DistrictId; seq: number; lanterns: Lantern[] }[];

export function CityShell({ initial, children }: { initial: Initial; children: React.ReactNode }) {
  const s = useCity((x) => x), { t } = useT(), path = usePathname(), router = useRouter();
  const label = useRef<HTMLDivElement>(null), sound = useRef<Sound | null>(null), clock = useRef(0), losses = useRef(0);
  const [start, setStart] = useState(false);
  for (const d of initial) if (!city.get().districts[d.id] && typeof window !== "undefined") queueMicrotask(() => city.load(d.id, d.seq, d.lanterns));

  useEffect(() => {
    const q = new URLSearchParams(location.search), found = detectTier(), motion = matchMedia("(prefers-reduced-motion: reduce)");
    city.set({ tier: found.tier, tierByHand: found.byHand, reduced: motion.matches, online: navigator.onLine });
    if (q.has("freeze")) { live.current.freeze = Number(q.get("freeze")); }
    if (q.has("hour")) city.set({ time: "manual", hour: Number(q.get("hour")) });
    const onMotion = () => city.set({ reduced: motion.matches }), net = () => city.set({ online: navigator.onLine });
    motion.addEventListener("change", onMotion); addEventListener("online", net); addEventListener("offline", net);
    // The first text is on screen before any 3D code is asked for.
    const id = requestAnimationFrame(() => setTimeout(() => setStart(true), 60));
    return () => { motion.removeEventListener("change", onMotion); removeEventListener("online", net); removeEventListener("offline", net); cancelAnimationFrame(id); };
  }, []);

  /* The address decides what the camera does, so links, Back and the canvas always agree. */
  const open = path.match(/^\/m\/([^/]+)$/)?.[1] ?? null;
  useEffect(() => { if (open) city.camera({ type: "VISIT", id: decodeURIComponent(open) }); else if (!/^\/(leave|search|threads)/.test(path)) city.camera({ type: "LEAVE" }); }, [open, path]);
  useEffect(() => { document.documentElement.style.overflow = s.camera.mode === "roam" && path === "/" ? "hidden" : ""; return () => { document.documentElement.style.overflow = ""; }; }, [s.camera.mode, path]);

  /* Hour of the night */
  useEffect(() => {
    const tick = () => { const c = city.get(); live.current.hour = c.time === "manual" ? c.hour : c.time === "now" ? kolkataHour(new Date()) : journeyHour(live.current.progress < 0.03 && location.pathname !== "/" ? 0.2 : live.current.progress); live.current.rain = c.rain === "auto" ? null : c.rain === "off" ? 0 : 1; };
    tick(); const id = setInterval(tick, 100); return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!s.sound) { sound.current?.stop(); return; }
    let on = true;
    void import("@/lib/sound").then(({ Sound }) => { if (!on) return; sound.current ??= new Sound(); void sound.current.start(); });
    return () => { on = false; };
  }, [s.sound]);
  useEffect(() => () => { sound.current?.close(); sound.current = null; }, []);
  useEffect(() => { if (s.camera.mode === "visiting" && s.camera.id !== "group") sound.current?.chime(); }, [s.camera]);
  const onFrame = useCallback((f: FrameInfo) => { where.x = f.x; where.z = f.z; const now = performance.now(), dt = (now - clock.current) / 1000; if (dt < 0.1) return; clock.current = now; sound.current?.update(f, Math.min(dt, 1), live.current.rain ?? f.day.rain); }, []);

  useEffect(() => goLive(), []);
  // A lantern you have just released is shown to you at once. Others see it after it has been read.
  const lanterns = useMemo(() => { const all = Object.values(s.districts).flatMap((d) => (d ? visibleLanterns(d) : [])); return s.own && !all.some((l) => l.id === s.own!.id) ? [...all, s.own] : all; }, [s.districts, s.own]);
  const placing = useMemo(() => (s.placing ? { free: ANCHORS.filter((a) => !s.placing!.taken.has(a.id)), chosen: s.placing.chosen } : null), [s.placing]);
  const hover = s.hover ? lanterns.find((l) => l.id === s.hover)?.title : null;
  const onLost = useCallback(() => { losses.current++; city.set({ ready: false }); if (losses.current > 1) city.set({ tier: "still", lost: true }); else { const tier = city.get().tier; city.set({ tier: null }); setTimeout(() => city.set({ tier }), 400); } }, []);
  const still = s.tier === "still" || s.tier === null;
  useEffect(() => { document.body.dataset.ready = s.tier === "still" || s.ready ? "1" : "0"; document.body.dataset.tier = s.tier ?? ""; document.body.dataset.camera = s.camera.mode; }, [s.ready, s.tier, s.camera.mode]);

  return (
    <>
      <div className="fixed inset-0 overflow-hidden bg-night" data-city>
        <StillCity active={still} />
        {start && s.tier && s.tier !== "still" && (
          <div className="absolute inset-0 transition-opacity duration-1000" style={{ opacity: s.ready ? 1 : 0, touchAction: s.camera.mode === "roam" ? "none" : "pan-y" }}>
            <Guard onFail={() => city.set({ tier: "still", lost: true, ready: false })}><CityCanvas tier={s.tier} reduced={s.reduced} live={live} camera={s.camera} lanterns={lanterns} arriving={s.arriving} emphasis={s.emphasis} threads={s.threads} placing={placing} label={label} paused={false} forceWebGL={typeof location !== "undefined" && location.search.includes("gl2")}
              onCamera={city.camera} onPick={(id) => { if (path === "/") walk.scrollY = scrollY; router.push(`/m/${encodeURIComponent(id)}`, { scroll: false }); }} onPickAnchor={(id) => { const p = city.get().placing; if (p) city.set({ placing: { ...p, chosen: id } }); }}
              onHover={(id) => city.set({ hover: id })} onReady={() => city.set({ ready: true })} onTier={(tier: Tier) => { if (!city.get().tierByHand) city.set({ tier, ready: false }); }} onLost={onLost} onStuck={() => { if (!city.get().ready) city.set({ tier: "still", lost: true }); }} onFrame={onFrame} /></Guard>
          </div>)}
        <div ref={label} aria-hidden className="pointer-events-none absolute left-0 top-0 whitespace-nowrap font-memory text-lg veil-text transition-opacity duration-200" style={{ opacity: hover && !open ? 1 : 0 }}>{hover}</div>
      </div>
      <Hud />
      {(s.lost || !s.online) && <p role="status" className="fixed inset-x-0 top-16 z-30 mx-auto w-fit max-w-[90vw] bg-night/90 px-4 py-2 text-sm">{t(s.online ? "lostNote" : "offline")}</p>}
      <p role="status" className="sr-only">{s.news ? t("arrived", { title: s.news }) : ""}</p>
      {children}
    </>
  );
}
