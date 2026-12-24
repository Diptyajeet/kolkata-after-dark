/** Contact sheet for reviewing many screenshots at once. node scripts/sheet.mjs out.png height a.png b.png ... */
import { createRequire } from "node:module";
const sharp = createRequire(new URL("../apps/web/package.json", import.meta.url))("sharp");
const [out, h, ...files] = process.argv.slice(2);
const parts = await Promise.all(files.map(async (f) => { const { data, info } = await sharp(f).resize({ height: Number(h) }).png().toBuffer({ resolveWithObject: true }); return { data, w: info.width }; }));
const max = 1500; let x = 0, y = 0, width = 0; const place = [];
for (const p of parts) { if (x && x + p.w > max) { x = 0; y += Number(h) + 6; } place.push({ input: p.data, left: x, top: y }); x += p.w + 6; width = Math.max(width, x); }
await sharp({ create: { width, height: y + Number(h), channels: 3, background: "#777" } }).composite(place).png().toFile(out);
