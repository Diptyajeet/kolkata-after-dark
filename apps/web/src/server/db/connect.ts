import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzleLite } from "drizzle-orm/pglite";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { ANCHORS, DISTRICTS } from "@kad/shared";
import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Connection = { db: Db; close(): Promise<void> };

/** Postgres when there is a URL. Otherwise PGlite, in a folder or in memory. */
export async function connect(o: { url?: string | null; dir?: string }): Promise<Connection> {
  if (o.url) {
    const { Pool } = await import("pg");
    // Today "require" already checks the certificate. Saying so in full stops a warning on every start.
    const pool = new Pool({ connectionString: o.url.replace("sslmode=require", "sslmode=verify-full"), max: Number(process.env.DATABASE_POOL ?? 5) });
    return { db: drizzlePg(pool, { schema }) as unknown as Db, close: () => pool.end() };
  }
  const [{ PGlite }, { vector }, { pg_trgm }] = await Promise.all([import("@electric-sql/pglite"), import("@electric-sql/pglite-pgvector"), import("@electric-sql/pglite/contrib/pg_trgm")]);
  if (o.dir) await mkdir(o.dir, { recursive: true });
  const lite = await PGlite.create({ ...(o.dir ? { dataDir: o.dir } : {}), extensions: { vector, pg_trgm } });
  return { db: drizzleLite(lite, { schema }) as unknown as Db, close: () => lite.close() };
}

export async function migrate(db: Db, folder = path.join(process.cwd(), "src/server/db/migrations")) {
  await db.execute(sql`CREATE TABLE IF NOT EXISTS migration (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  for (const name of (await readdir(/* turbopackIgnore: true */ folder)).filter((f) => f.endsWith(".sql")).sort()) {
    const text = await readFile(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ folder, name), "utf8");
    await db.transaction(async (tx) => {
      await tx.execute(sql`LOCK TABLE migration IN EXCLUSIVE MODE`);
      const done = await tx.select({ one: sql`1` }).from(sql`migration`).where(sql`name = ${name}`);
      if (done.length) return;
      for (const part of text.replace(/^--.*$/gm, "").split(/;\s*$/m)) if (part.trim()) await tx.execute(sql.raw(part));
      await tx.execute(sql`INSERT INTO migration (name) VALUES (${name})`);
    });
  }
  await db.insert(schema.district).values(DISTRICTS.map((id) => ({ id }))).onConflictDoNothing();
  await db.insert(schema.anchor).values(ANCHORS.map((a) => ({ id: a.id, districtId: a.district, spot: a.spot, pos: { x: a.x, y: a.z }, y: a.y })))
    .onConflictDoUpdate({ target: schema.anchor.id, set: { pos: sql`excluded.pos`, y: sql`excluded.y`, spot: sql`excluded.spot` } });
}
