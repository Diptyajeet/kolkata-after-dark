/** Records docs/demo.gif from a running city: node scripts/make-demo.mjs (BASE_URL) */
import { chromium } from "@playwright/test";
import { createRequire } from "node:module";
import path from "node:path";
const sharp = createRequire(path.resolve("apps/web/package.json"))("sharp"), base = process.env.BASE_URL ?? "http://localhost:3000";
const b = await chromium.launch({ channel: process.env.CHANNEL ?? "chrome", args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }), frames = [], delay = [];
await p.goto(`${base}/?tier=medium`); await p.waitForSelector("body[data-ready='1']", { timeout: 60_000 });
const wait = (n) => p.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i > n ? r() : requestAnimationFrame(f)); f(); }), n);
const snap = async (ms = 110) => { frames.push(await sharp(await p.screenshot()).resize(640).png().toBuffer()); delay.push(ms); };
const at = (id) => p.evaluate((i) => { const r = document.getElementById(i).getBoundingClientRect(); return r.top + scrollY + r.height / 2 - innerHeight / 2; }, id);
const walk = async (from, to, n) => { const a = await at(from), z = await at(to); for (let i = 0; i <= n; i++) { await p.evaluate((y) => scrollTo(0, y), a + ((z - a) * i) / n); await wait(9); await snap(i === n || i === 0 ? 900 : 110); } };
await p.evaluate((y) => scrollTo(0, y), await at("river")); await wait(90);
await walk("river", "ghat", 14);
await p.locator('#ghat a[href^="/m/"]').first().click(); await p.waitForSelector("body[data-camera=visiting]"); await wait(60); await snap(1600); await p.goBack(); await p.waitForSelector("body[data-camera=path]"); await wait(60);
await p.evaluate((y) => scrollTo(0, y), await at("college")); await p.waitForFunction(() => document.querySelector("canvas").dataset.built.includes("college-street")); await wait(120);
await walk("college", "tram", 8); await walk("tram", "pandal", 22);
await b.close(); await sharp(frames, { join: { animated: true } }).gif({ delay, colours: 96, effort: 7, interFrameMaxError: 10, dither: 0.5 }).toFile("docs/demo.gif"); console.log(`${frames.length} frames`);
