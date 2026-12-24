import "server-only";
import path from "node:path";
import { env, isLocal } from "../env";
import { connect, migrate, type Connection, type Db } from "./connect";
import { addSamples } from "../samples";

const store = globalThis as typeof globalThis & { __kadDb?: Promise<Connection> };

/** One connection per process. Next.js bundles share it, because PGlite allows only one opener. */
export async function getDb(): Promise<Db> {
  store.__kadDb ??= (async () => {
    const url = env.databaseUrl;
    if (!url && !isLocal) throw new Error("DATABASE_URL must be set in production");
    const c = await connect({ url, dir: process.env.KAD_DATA_DIR ?? path.join(process.cwd(), ".data", "pg") });
    if (!url) { await migrate(c.db); await addSamples(c.db); }
    return c;
  })();
  store.__kadDb.catch(() => { delete store.__kadDb; });
  return (await store.__kadDb).db;
}
export type { Db };
