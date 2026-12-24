/**
 * Page speed, download size, draw calls and memory, on a running production build (`pnpm build`, then `pnpm start`).
 * node scripts/bench-web.mjs [vitals] [draws] [memory]   (BASE_URL, CHANNEL)
 */
import { chromium } from "@playwright/test";
import os from "node:os";
const base = process.env.BASE_URL ?? "http://localhost:3000", asked = process.argv.slice(2), want = (n) => !asked.length || asked.includes(n);
const launch = (headless) => chromium.launch({ headless, channel: process.env.CHANNEL ?? "chrome", args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--window-size=1480,1040"] });
console.log(`${new Date().toISOString()} | ${os.cpus()[0].model.trim()} | free ${(os.freemem() / 2 ** 30).toFixed(1)} GB`);
const ready = (p, ms = 90_000) => p.waitForSelector("body[data-ready='1']", { timeout: ms });
const frames = (p, n) => p.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i > n ? r() : requestAnimationFrame(f)); f(); }), n);

if (want("vitals")) {
  const b = await launch(true);
  for (const [name, path] of [["Home", "/"], ["All memories", "/memories"], ["One memory", "/m/sample-string-6"]]) {
    const runs = [];
    for (let i = 0; i < 3; i++) {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true }), p = await c.newPage(), cdp = await c.newCDPSession(p); let bytes = 0, at3d = 0;
      await cdp.send("Network.enable"); cdp.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; });
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 }); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await p.addInitScript(() => { window.__v = { lcp: 0, cls: 0, inp: 0 }; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__v.cls += e.value; }).observe({ type: "layout-shift", buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) window.__v.inp = Math.max(window.__v.inp, e.duration); }).observe({ type: "event", durationThreshold: 16, buffered: true }); });
      await p.goto(base + path); if (await p.locator("[data-city]").count()) { await ready(p); at3d = await p.evaluate(() => performance.now()); }
      const lcp = await p.evaluate(() => window.__v.lcp), load = bytes;
      const menu = p.locator("button[data-for=menu]"); if (await menu.count()) { await menu.tap(); await frames(p, 5); await menu.tap(); await frames(p, 5); }
      const v = await p.evaluate(() => window.__v); runs.push({ lcp, cls: v.cls, inp: v.inp, kb: load / 1024, at3d }); await c.close();
    }
    const mid = (k) => runs.map((r) => r[k]).sort((a, z) => a - z)[1];
    console.log(`${name}: LCP ${(mid("lcp") / 1000).toFixed(2)} s | CLS ${mid("cls").toFixed(3)} | slowest tap ${mid("inp") || "under 16"} ms | downloaded ${mid("kb").toFixed(0)} KB${mid("at3d") ? ` | 3D shown after ${(mid("at3d") / 1000).toFixed(1)} s` : ""}  (middle of 3, 4x slower CPU, 1.6 Mbit/s, 150 ms)`);
  }
  await b.close();
}
const stops = async (p) => p.locator("[data-stop]").evaluateAll((e) => e.map((x) => x.id));
const goTo = async (p, id) => { await p.evaluate((i) => document.getElementById(i).scrollIntoView({ block: "center", behavior: "instant" }), id); const need = { college: "college-street", tram: "college-street", lane: "kumartuli", pandal: "kumartuli", dawn: "kumartuli" }[id] ?? "howrah"; await p.waitForFunction((d) => document.querySelector("canvas")?.dataset.built?.split(" ").includes(d), need, { timeout: 30_000 }); await frames(p, 70); };
if (want("draws")) {
  const b = await launch(false);
  for (const tier of ["medium", "low", "high"]) { const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); await p.addInitScript(() => { window.__kadMeasure = true; }); await p.goto(`${base}/?tier=${tier}`); await ready(p); const out = []; for (const id of await stops(p)) { await goTo(p, id); const k = await p.evaluate(() => window.__kad); out.push([id, k.drawCalls, k.triangles, k.backend]); } const most = out.reduce((a, x) => (x[1] > a[1] ? x : a)), tri = out.reduce((a, x) => (x[2] > a[2] ? x : a)); console.log(`Draw calls at ${tier}: at most ${most[1]} (${most[0]}). Triangles: at most ${tri[2].toLocaleString("en")} (${tri[0]}). ${most[3]}`); await p.close(); }
  await b.close();
}
if (want("memory")) {
  const b = await launch(false), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), cdp = await p.context().newCDPSession(p);
  await p.addInitScript(() => { window.__kadMeasure = true; }); await p.goto(`${base}/?tier=medium`); await ready(p); const ids = await stops(p);
  for (let round = 1; round <= 4; round++) { for (const id of ids) await goTo(p, id); await goTo(p, ids[0]); await cdp.send("HeapProfiler.collectGarbage"); const { usedSize } = await cdp.send("Runtime.getHeapUsage"), k = await p.evaluate(() => window.__kad); console.log(`Round ${round}, every stop visited: heap ${(usedSize / 2 ** 20).toFixed(1)} MB, ${k.geometries} geometries, ${k.textures} textures, ${k.districts} districts loaded`); }
  await b.close();
}
