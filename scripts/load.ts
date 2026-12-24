/**
 * Holds many live connections against its own copy of the Worker, and measures how fast an event reaches everyone.
 * pnpm load   (CONNECTIONS=200, SECONDS=20). With READ_URL=http://localhost:3000 it also measures the main read endpoint of a running site.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { ANCHORS } from "../packages/shared/src/anchors";
import { signBody, signToken } from "../packages/shared/src/token";
const N = Number(process.env.CONNECTIONS ?? 200), seconds = Number(process.env.SECONDS ?? 20), port = 8827, site = "http://localhost:3999", secret = "load-test-secret-that-is-only-used-here";
const edge = path.resolve(import.meta.dirname, "../apps/edge"), state = mkdtempSync(path.join(os.tmpdir(), "kad-load-"));
const bin = path.join(path.dirname(createRequire(path.join(edge, "package.json")).resolve("wrangler/package.json")), "bin/wrangler.js");
const child = spawn(process.execPath, [bin, "dev", "--port", String(port), "--ip", "127.0.0.1", "--persist-to", state, "--var", `SITE_URL:${site}`, "--var", `INTERNAL_SECRET:${secret}`, "--show-interactive-dev-session=false", "--log-level", "error"], { cwd: edge, stdio: "ignore", env: { ...process.env, WRANGLER_SEND_METRICS: "false" } });
const pct = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))]?.toFixed(0) ?? "-";
try {
  for (let i = 0; ; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/health`)).ok) break; } catch { if (i > 150) throw new Error("The Worker did not start"); } await new Promise((r) => setTimeout(r, 200)); }
  console.log(`${new Date().toISOString()} | ${os.cpus()[0]!.model.trim()} | ${N} connections for ${seconds} s, local Worker`);
  const sentAt = new Map<number, number>(), delays: number[] = [], opened: number[] = []; let bytes = 0, messages = 0, closed = 0, ending = false, count = 0;
  const open = async (i: number) => {
    const token = await signToken(secret, "live", { district: "howrah" }, 180), t = performance.now(), ws = new WebSocket(`ws://127.0.0.1:${port}/live/howrah?token=${token}`, { headers: { origin: site } } as never);
    await new Promise<void>((ok, bad) => { ws.onopen = () => ok(); ws.onerror = () => bad(new Error(`Connection ${i} failed`)); }); opened.push(performance.now() - t);
    ws.onclose = () => { if (!ending) closed++; };
    ws.onmessage = (e) => { const text = String(e.data); bytes += text.length; messages++; const m = JSON.parse(text) as { type: string; events?: { seq: number }[]; count?: number }; if (m.type === "events") for (const x of m.events!) { const s = sentAt.get(x.seq); if (s) delays.push(performance.now() - s); } if (m.type === "boats") count = m.count!; };
    ws.send(JSON.stringify({ type: "hello", after: 0 })); return ws;
  };
  const all: WebSocket[] = []; for (let i = 0; i < N; i += 20) all.push(...(await Promise.all(Array.from({ length: Math.min(20, N - i) }, (_, k) => open(i + k)))));
  const boats = setInterval(() => { for (let k = 0; k < all.length; k += 4) all[(k + Math.floor(Math.random() * 4)) % all.length]!.send(JSON.stringify({ type: "boat", x: Math.random() * 2 - 1, z: Math.random() * 2 - 1 })); }, 1000);
  const events = 20; bytes = messages = 0; const start = performance.now();
  for (let seq = 1; seq <= events; seq++) { const a = ANCHORS[seq]!, body = JSON.stringify([{ type: "lit", seq, district: "howrah", lantern: { id: `load-${seq}`, anchorId: a.id, x: a.x, y: a.y, z: a.z, title: "Load", kind: "text", sample: true } }]); sentAt.set(seq, performance.now());
    const r = await fetch(`http://127.0.0.1:${port}/internal/events`, { method: "POST", headers: { "x-signature": await signBody(secret, body) }, body }); if (!r.ok) throw new Error(`Event refused: ${r.status}`); await new Promise((r) => setTimeout(r, (seconds * 1000) / events)); }
  const took = (performance.now() - start) / 1000; clearInterval(boats); ending = true; for (const w of all) w.close();
  console.log(`opened ${opened.length}/${N}, lost ${closed}, the room counted ${count}\nconnect: p50 ${pct(opened, 0.5)} ms, p95 ${pct(opened, 0.95)} ms\nevents: ${delays.length}/${events * N} delivered, p50 ${pct(delays, 0.5)} ms, p95 ${pct(delays, 0.95)} ms, max ${pct(delays, 1)} ms\ntraffic: ${(messages / took).toFixed(0)} messages/s, ${(bytes / took / N / 1024).toFixed(2)} KB/s for each visitor`);
  if (closed || delays.length !== events * N) process.exitCode = 1;
  if (process.env.READ_URL) { const times: number[] = []; let bad = 0; const t = performance.now(); await Promise.all(Array.from({ length: 20 }, async () => { while (performance.now() - t < 10_000) { const s = performance.now(), /* Each request plays a different visitor, because the limit is per visitor. A host such as Vercel overwrites this header. */ r = await fetch(`${process.env.READ_URL}/api/city/howrah`, { headers: { "x-real-ip": `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` } }); await r.arrayBuffer(); if (r.ok) times.push(performance.now() - s); else bad++; } })); console.log(`GET /api/city/howrah, 20 at a time: ${(times.length / 10).toFixed(0)} a second, p50 ${pct(times, 0.5)} ms, p95 ${pct(times, 0.95)} ms, ${bad} refused`); }
} finally { child.kill(); await new Promise((r) => setTimeout(r, 1500)); try { rmSync(state, { recursive: true, force: true }); } catch { /* Windows may still hold a file. It is in the temp folder. */ } }
process.exit();
