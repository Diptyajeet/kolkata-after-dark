"use client";
import { DISTRICT_ORIGIN, type DistrictId, type Lantern, type ServerMessage } from "@kad/shared";
import { city, live } from "./store";

const CENTRE: Record<DistrictId, [number, number]> = { howrah: [30, -45], "college-street": [DISTRICT_ORIGIN["college-street"].x, DISTRICT_ORIGIN["college-street"].z], kumartuli: [DISTRICT_ORIGIN.kumartuli.x, DISTRICT_ORIGIN.kumartuli.z] };
export const where = { x: 0, z: 0 };
const nearest = () => (Object.keys(CENTRE) as DistrictId[]).reduce((a, b) => (Math.hypot(where.x - CENTRE[a][0], where.z - CENTRE[a][1]) <= Math.hypot(where.x - CENTRE[b][0], where.z - CENTRE[b][1]) ? a : b));

/** Stays connected to the district the camera is in. After a break it asks for the events it missed. */
export function goLive(): () => void {
  let ws: WebSocket | null = null, at: DistrictId | null = null, tries = 0, stopped = false, retry: ReturnType<typeof setTimeout> | undefined, you = "", sent = { x: 9, z: 9 }, caughtUp = false;
  const again = () => { if (stopped) return; clearTimeout(retry); const wait = Math.min(30_000, 800 * 2 ** tries++) * (0.6 + Math.random() * 0.8); retry = setTimeout(open, wait); };
  const down = () => { ws = null; live.current.boats = []; delete document.body.dataset.live; city.set({ visitors: 0 }); };
  async function reload(id: DistrictId) { const r = await fetch(`/api/city/${id}`); if (!r.ok) throw new Error("no city"); const d = (await r.json()) as { seq: number; lanterns: Lantern[] }; city.load(id, d.seq, d.lanterns); }
  async function open() {
    if (stopped || !navigator.onLine) return;
    const id = nearest(); at = id; caughtUp = false;
    try {
      const r = await fetch(`/api/live-token?district=${id}`); if (!r.ok) throw new Error("no token");
      const { url } = (await r.json()) as { url: string }; if (stopped || at !== id) return;
      const s = new WebSocket(url); ws = s;
      s.onopen = () => { tries = 0; sent = { x: 9, z: 9 }; s.send(JSON.stringify({ type: "hello", after: city.get().districts[id]?.seen.upTo ?? 0 })); document.body.dataset.live = id; };
      s.onmessage = (e) => {
        if (e.data === "pong") return; const m = JSON.parse(String(e.data)) as ServerMessage;
        if (m.type === "welcome") you = m.you;
        else if (m.type === "events") { city.apply(id, m.events, true); if (!caughtUp) caughtUp = true; else if ((city.get().districts[id]?.seen.upTo ?? 0) < m.latest) s.send(JSON.stringify({ type: "hello", after: city.get().districts[id]?.seen.upTo ?? 0 })); }
        else if (m.type === "reload") void reload(id).catch(() => s.close());
        else { live.current.boats = id === "howrah" ? m.boats.filter(([b]) => b !== you) : []; if (city.get().visitors !== m.count) city.set({ visitors: m.count }); }
      };
      s.onclose = () => { if (ws !== s) return; down(); again(); };
    } catch { again(); }
  }
  const beat = setInterval(() => {
    if (ws?.readyState !== WebSocket.OPEN) return;
    if (nearest() !== at) { const old = ws; ws = null; old.close(1000); tries = 0; void open(); return; }
    if (at !== "howrah" || document.hidden) return;
    const clamp = (v: number) => Math.min(1, Math.max(-1, v)), x = clamp((where.x + 30) / 95), z = clamp((where.z + 62) / 95);
    if (Math.hypot(x - sent.x, z - sent.z) > 0.015) { sent = { x, z }; ws.send(JSON.stringify({ type: "boat", x: +x.toFixed(3), z: +z.toFixed(3) })); }
  }, 600);
  const ping = setInterval(() => { if (ws?.readyState === WebSocket.OPEN) ws.send("ping"); }, 25_000);
  const online = () => { tries = 0; clearTimeout(retry); if (!ws) void open(); };
  // Closing waits for an answer from the server, and none can come now. So let go at once.
  const offline = () => { const s = ws; if (!s) return; down(); s.close(); };
  addEventListener("online", online); addEventListener("offline", offline); void open();
  return () => { stopped = true; clearInterval(beat); clearInterval(ping); clearTimeout(retry); removeEventListener("online", online); removeEventListener("offline", offline); const s = ws; ws = null; s?.close(1000); delete document.body.dataset.live; live.current.boats = []; };
}
