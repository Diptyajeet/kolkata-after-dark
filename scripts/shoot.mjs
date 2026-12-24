/** Screenshots of any view. node scripts/shoot.mjs <out-dir> <name=path[@WxH]> ... */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const [out, ...shots] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const base = process.env.BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: process.env.CHANNEL ?? "chromium", args: ["--enable-unsafe-webgpu", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const shot of shots) {
  const [, name, path, size] = shot.match(/^([^=]+)=(.*?)(?:@(\d+x\d+))?$/);
  const [width, height] = (size ?? "1440x900").split("x").map(Number);
  const page = await browser.newPage({ viewport: { width, height } });
  const logs = [];
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) logs.push(m.text().slice(0, 400)); });
  page.on("pageerror", (e) => logs.push("PAGEERROR " + e.message.slice(0, 400)));
  await page.goto(base + path);
  await page.waitForSelector("body[data-ready='1']", { timeout: 60_000 }).catch(() => logs.push("NOT READY"));
  await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 12 ? r() : requestAnimationFrame(f)); f(); }));
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(name, [...new Set(logs)].slice(0, 6).join("\n  ") || "clean");
  await page.close();
}
await browser.close();
