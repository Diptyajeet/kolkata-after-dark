/** Unpacks the two halves of Tiro Bangla for the share images. Each half gets its own family name, so the text engine can use both at once. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { inflateSync } from "node:zlib";
const web = path.resolve(import.meta.dirname, "../apps/web"), out = path.join(web, "assets"); mkdirSync(out, { recursive: true });
const swap = (b, from, to) => { for (const enc of ["latin1", "utf16be"]) { const code = (s) => { const x = Buffer.from(s, enc === "latin1" ? "latin1" : "utf16le"); return enc === "latin1" ? x : x.swap16(); }; const f = code(from), t = code(to); for (let i = b.indexOf(f); i >= 0; i = b.indexOf(f, i + 1)) t.copy(b, i); } return b; };
for (const [half, name] of [["bengali", "Kad Bengali"], ["latin", "Kad English"]]) {
  const w = readFileSync(path.join(web, `node_modules/@fontsource/tiro-bangla/files/tiro-bangla-${half}-400-normal.woff`)), n = w.readUInt16BE(12), tables = [];
  for (let i = 0; i < n; i++) { const o = 44 + i * 20, tag = w.toString("latin1", o, o + 4), at = w.readUInt32BE(o + 4), packed = w.readUInt32BE(o + 8), full = w.readUInt32BE(o + 12), raw = w.subarray(at, at + packed); let data = Buffer.from(packed < full ? inflateSync(raw) : raw); if (tag === "name") data = swap(swap(data, "Tiro Bangla", name), "TiroBangla", name.replace(" ", "")); tables.push({ tag, data, sum: w.readUInt32BE(o + 16) }); }
  const head = Buffer.alloc(12 + n * 16), k = Math.floor(Math.log2(n)); w.copy(head, 0, 4, 8); head.writeUInt16BE(n, 4); head.writeUInt16BE(16 << k, 6); head.writeUInt16BE(k, 8); head.writeUInt16BE(n * 16 - (16 << k), 10);
  let at = head.length; const body = tables.map((t, i) => { const o = 12 + i * 16; head.write(t.tag, o, "latin1"); head.writeUInt32BE(t.sum, o + 4); head.writeUInt32BE(at, o + 8); head.writeUInt32BE(t.data.length, o + 12); const pad = Buffer.alloc((4 - (t.data.length % 4)) % 4); at += t.data.length + pad.length; return Buffer.concat([t.data, pad]); });
  writeFileSync(path.join(out, `${half}.ttf`), Buffer.concat([head, ...body])); console.log(half, name, at);
}
