/** Makes the still pictures from the 3D scene. Needs the web server running. */
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
const sharp = createRequire(new URL("../apps/web/package.json", import.meta.url))("sharp");
const ids = [...readFileSync(new URL("../apps/web/src/lib/chapters.ts", import.meta.url), "utf8").matchAll(/id: "([\w-]+)", still/g)].map((m) => m[1]).filter((id) => !process.argv[2] || process.argv.slice(2).includes(id));
const tmp = "docs/visual-log/_wip/stills", out = "apps/web/public/stills"; mkdirSync(out, { recursive: true });
execFileSync(process.execPath, ["scripts/shoot.mjs", tmp, ...ids.flatMap((id) => [`${id}-wide=/?freeze=12&tier=high#${id}@1600x1000`, `${id}-tall=/?freeze=12&tier=high#${id}@820x1180`])], { stdio: "inherit", env: { ...process.env, CLEAN: "1" } });
await Promise.all(ids.flatMap((id) => ["wide", "tall"].map(async (k) => { const f = `${out}/${id}-${k}.webp`; await sharp(`${tmp}/${id}-${k}.png`).webp({ quality: 74, effort: 6 }).toFile(f); console.log(f, Math.round(statSync(f).size / 1024), "KB"); })));
rmSync(tmp, { recursive: true });
