/** A move, as a row of pictures. node scripts/frames.mjs out.png walk under college 8 | node scripts/frames.mjs out.png open /m/sample-string-6 8 */
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
const [out, kind, a, b, c] = process.argv.slice(2), base = process.env.BASE_URL ?? "http://localhost:3000", tmp = `docs/visual-log/_wip/frames-${process.pid}`; mkdirSync(tmp, { recursive: true });
const br = await chromium.launch({ channel: process.env.CHANNEL ?? "chrome", args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] }), p = await br.newPage({ viewport: { width: 960, height: 600 }, ...(process.env.REDUCED ? { reducedMotion: "reduce" } : {}) }), files = [];
await p.goto(`${base}/?tier=medium`); await p.waitForSelector("body[data-ready='1']", { timeout: 60_000 });
const shot = async () => { const f = `${tmp}/${String(files.length).padStart(2, "0")}.png`; await p.screenshot({ path: f }); files.push(f); };
const centre = (id) => p.evaluate((i) => { const r = document.getElementById(i).getBoundingClientRect(); return r.top + scrollY + r.height / 2 - innerHeight / 2; }, id), wait = (n) => p.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i > n ? r() : requestAnimationFrame(f)); f(); }), n);
if (kind === "walk") { const y0 = await centre(a), y1 = await centre(b), n = Number(c ?? 8); await p.evaluate((y) => scrollTo(0, y), y0); await wait(80); for (let i = 0; i < n; i++) { await p.evaluate((y) => scrollTo(0, y), y0 + ((y1 - y0) * i) / (n - 1)); await wait(26); await shot(); } }
else { const stop = process.env.STOP ?? "ghat", y = await centre(stop); await p.evaluate((v) => scrollTo(0, v), y); await wait(80); await shot(); await p.locator(`#${stop} a[href^="/m/"]`).first().click(); for (let i = 1; i < Number(b ?? 8); i++) await shot(); await p.waitForSelector("body[data-camera=visiting]"); await shot(); await p.goBack(); for (let i = 0; i < 4; i++) await shot(); }
await br.close(); execFileSync(process.execPath, ["scripts/sheet.mjs", out, "230", ...files], { stdio: "inherit" });
