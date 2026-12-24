/** A clean city for the browser tests. It removes only its own test data, under apps/web/.data/e2e. */
import { rmSync } from "node:fs";
import path from "node:path";
rmSync(path.resolve(import.meta.dirname, "../apps/web/.data/e2e"), { recursive: true, force: true });
process.argv.push("--built");
await import("./dev.mjs");
