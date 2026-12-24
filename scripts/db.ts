/**
 * Database commands. With DATABASE_URL they use that database. Without it they use the local one, so stop `pnpm dev` first.
 * pnpm db:migrate | pnpm samples:add | pnpm samples:remove
 */
import path from "node:path";
import { connect, migrate } from "../apps/web/src/server/db/connect";
import { addSamples, removeSamples } from "../apps/web/src/server/samples";
const web = path.resolve(import.meta.dirname, "../apps/web"), url = process.env.DATABASE_URL ?? null, what = process.argv[2];
const c = await connect({ url, dir: process.env.KAD_DATA_DIR ?? path.join(web, ".data", "pg") });
try {
  await migrate(c.db, path.join(web, "src/server/db/migrations"));
  if (what === "migrate") console.log("The database is up to date.");
  else if (what === "add-samples") console.log(`${await addSamples(c.db)} samples added.`);
  else if (what === "remove-samples") console.log(`${await removeSamples(c.db)} samples removed.`);
  else { console.error("Use migrate, add-samples or remove-samples."); process.exitCode = 1; }
} finally { await c.close(); }
