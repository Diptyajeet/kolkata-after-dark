/**
 * Screenshots of any view, three at a time.
 * node scripts/shoot.mjs <out-dir> <name=path[@WxH]> ...   A #hash in the path centres that chapter.
 * LANG_BN=1 uses Bengali. CLEAN=1 hides all interface, for making the still pictures.
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const [out, ...shots] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const base = process.env.BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: process.env.CHANNEL ?? "chrome", args: ["--enable-unsafe-webgpu", "--enable-gpu", "--ignore-gpu-blocklist"] });
const noise = /THREE.Clock|PCFSoft|powerPreference|React DevTools|HMR/;
async function one(shot) {
  const [, name, path, size] = shot.match(/^([^=]+)=(.*?)(?:@(\d+x\d+))?$/);
  const [width, height] = (size ?? "1440x900").split("x").map(Number);
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: path.includes("reduced") ? "reduce" : "no-preference" });
  if (process.env.LANG_BN) await context.addCookies([{ name: "lang", value: "bn", url: base }]);
  const page = await context.newPage(), logs = [];
  page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !noise.test(m.text())) logs.push(m.text().slice(0, 500)); });
  page.on("pageerror", (e) => logs.push("PAGEERROR " + e.message.slice(0, 500)));
  await page.goto(base + path);
  if (await page.locator("[data-city]").count()) await page.waitForSelector("body[data-ready='1']", { timeout: 45_000 }).catch(() => logs.push("NOT READY"));
  const id = path.split("#")[1];
  if (id) await page.evaluate((i) => document.getElementById(i)?.scrollIntoView({ block: "center", behavior: "instant" }), id);
  if (path.includes("/m/")) await page.waitForSelector("body[data-camera='visiting'], body[data-tier='still']", { timeout: 15_000 }).catch(() => logs.push("camera did not arrive"));
  if (process.env.CLEAN) await page.addStyleTag({ content: "main,main *,header,[role=group],nextjs-portal{visibility:hidden!important}" });
  // Let the camera settle: wait for frames, not for a fixed time.
  await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 75 ? r() : requestAnimationFrame(f)); f(); }));
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(name, [...new Set(logs)].slice(0, 5).join("\n  ") || "clean");
  await context.close();
}
const queue = [...shots];
await Promise.all([1, 2, 3].map(async () => { while (queue.length) { const s = queue.shift(); await one(s).catch((e) => console.log("FAILED", s, e.message.slice(0, 300))); } }));
await browser.close();
