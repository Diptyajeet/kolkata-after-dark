"use client";
import { useSyncExternalStore } from "react";
import { applyEvent, cameraReducer, emptyCity, initialCamera, type CameraEvent, type CameraState, type CityEvent, type CityState, type DistrictId, type Lantern, type Tier } from "@kad/shared";
import type { CityLive } from "@kad/scene";

export type TimeMode = "journey" | "now" | "manual";
export type RainMode = "auto" | "off" | "on";
export type City = {
  tier: Tier | null; tierByHand: boolean; reduced: boolean; ready: boolean; lost: boolean; online: boolean; camera: CameraState;
  time: TimeMode; hour: number; rain: RainMode; sound: boolean; hover: string | null;
  districts: Partial<Record<DistrictId, CityState>>; arriving: ReadonlySet<string>; emphasis: ReadonlySet<string> | null; threads: readonly (readonly string[])[];
  placing: { chosen: string | null; taken: ReadonlySet<string> } | null; visitors: number; own: Lantern | null; news: string | null;
};
let state: City = { tier: null, tierByHand: false, reduced: false, ready: false, lost: false, online: true, camera: initialCamera, time: "journey", hour: 19.6, rain: "auto", sound: false, hover: null, districts: {}, arriving: new Set(), emphasis: null, threads: [], placing: null, visitors: 0, own: null, news: null };
const listeners = new Set<() => void>();
const server = state;

/** Read on every frame by the scene. Writing here never re-renders React. */
export const live: { current: CityLive } = { current: { progress: 0, hour: 18.4, rain: null, boats: [] } };
/** Scroll position of the walk, kept while a memory is open. */
export const walk = { scrollY: 0 };

export const city = {
  get: () => state,
  set(next: Partial<City>) { state = { ...state, ...next }; listeners.forEach((l) => l()); },
  camera(e: CameraEvent) { const camera = cameraReducer(state.camera, e); if (camera !== state.camera) city.set({ camera }); },
  load(id: DistrictId, seq: number, lanterns: readonly Lantern[]) {
    const old = state.districts[id];
    if (!old || old.seen.upTo < seq) city.set({ districts: { ...state.districts, [id]: emptyCity(seq, lanterns) } });
  },
  apply(id: DistrictId, events: readonly CityEvent[], announce: boolean) {
    const before = state.districts[id] ?? emptyCity(), after = events.reduce(applyEvent, before);
    if (after === before) return;
    const lit = announce ? events.flatMap((e) => (e.type === "lit" && !before.entries.get(e.lantern.id)?.lantern ? [e.lantern] : [])) : [], fresh = lit.map((l) => l.id).filter((id) => id !== state.own?.id);
    city.set({ districts: { ...state.districts, [id]: after }, ...(fresh.length ? { arriving: new Set([...state.arriving, ...fresh]) } : {}), ...(lit.length ? { news: lit.at(-1)!.title } : {}) });
  },
};
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
export function useCity<V>(pick: (s: City) => V): V { return useSyncExternalStore(subscribe, () => pick(state), () => pick(server)); }
