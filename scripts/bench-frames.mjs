/**
 * Frame time of the 3D view in a real, visible Chrome window.
 * node scripts/bench-frames.mjs "name=/path" ...   (BASE_URL, SECONDS=8, UNCAPPED=1 to show headroom)
 */
import { chromium } from "@playwright/test";
import os from "node:os";
const base = process.env.BASE_URL ?? "http://localhost:3000", seconds = Number(process.env.SECONDS ?? 8);
const args = ["--window-size=1480,1040", ...(process.env.UNCAPPED ? ["--disable-gpu-vsync", "--disable-frame-rate-limit"] : [])];
const browser = await chromium.launch({ headless: false, channel: process.env.CHANNEL ?? "chrome", args });
console.log(`${new Date().toISOString()} | ${os.cpus()[0].model.trim()} | free ${(os.freemem() / 2 ** 30).toFixed(1)} GB | ${process.env.UNCAPPED ? "uncapped" : "vsync"}`);
for (const shot of process.argv.slice(2)) {
  const i = shot.indexOf("="), name = shot.slice(0, i), path = shot.slice(i + 1);
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  await page.addInitScript(() => { window.__kadMeasure = true; });
  await page.goto(base + path);
  await page.waitForSelector("body[data-ready='1']", { timeout: 60_000 });
  const r = await page.evaluate((s) => new Promise((done) => {
    const times = []; let last = 0, start = 0;
    const f = (t) => { if (!start) start = t; if (t - start > 2000) { if (last) times.push(t - last); last = t; } if (t - start < 2000 + s * 1000) requestAnimationFrame(f); else { times.sort((a, b) => a - b); const q = (p) => times[Math.floor(times.length * p)]; done({ mean: times.reduce((a, b) => a + b) / times.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), n: times.length, draws: window.__kad?.info.render.drawCalls, tris: window.__kad?.info.render.triangles, backend: window.__kad?.backend, dpr: document.querySelector("canvas").width / document.querySelector("canvas").clientWidth }); } };
    requestAnimationFrame(f);
  }), seconds);
  console.log(`${name}: ${(1000 / r.mean).toFixed(1)} fps mean | p50 ${r.p50.toFixed(1)} ms, p95 ${r.p95.toFixed(1)} ms, p99 ${r.p99.toFixed(1)} ms | ${r.draws} draws, ${r.tris} triangles | ${r.backend}, dpr ${r.dpr}`);
  await page.close();
}
await browser.close();
