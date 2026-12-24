/** Starts the web server and the local Cloudflare simulation together. No accounts are needed. */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."), prod = process.argv.includes("--built"), port = process.env.PORT ?? "3000", edge = process.env.EDGE_PORT ?? "8787";
const bin = (app, pkg, rel) => path.join(path.dirname(createRequire(path.join(root, "apps", app, "package.json")).resolve(`${pkg}/package.json`)), rel);
const site = process.env.SITE_URL ?? `http://localhost:${port}`, env = { ...process.env, KAD_LOCAL: "1", SITE_URL: site, EDGE_URL: process.env.EDGE_URL ?? `http://127.0.0.1:${edge}`, NEXT_TELEMETRY_DISABLED: "1", WRANGLER_SEND_METRICS: "false" };
const secret = process.env.INTERNAL_SECRET ?? "local-only-internal_secret-not-for-production", state = process.env.KAD_EDGE_DIR ?? ".wrangler/state";
const run = (name, app, args) => {
  const c = spawn(process.execPath, args, { cwd: path.join(root, "apps", app), env, stdio: ["ignore", "pipe", "pipe"] });
  for (const s of [c.stdout, c.stderr]) s.on("data", (d) => String(d).split(/\r?\n/).filter(Boolean).forEach((l) => console.log(`[${name}] ${l}`)));
  c.on("exit", (code) => { if (!closing) { console.log(`[${name}] stopped (${code})`); stop(code ?? 1); } }); return c;
};
let closing = false;
const children = [
  run("edge", "edge", [bin("edge", "wrangler", "bin/wrangler.js"), "dev", "--port", edge, "--ip", "127.0.0.1", "--persist-to", state, "--var", `SITE_URL:${site}`, "--var", `INTERNAL_SECRET:${secret}`, "--show-interactive-dev-session=false"]),
  run("web", "web", [bin("web", "next", "dist/bin/next"), prod ? "start" : "dev", "-p", port]),
];
function stop(code = 0) { if (closing) return; closing = true; children.forEach((c) => c.kill()); setTimeout(() => process.exit(code), 400); }
process.on("SIGINT", () => stop()); process.on("SIGTERM", () => stop());
