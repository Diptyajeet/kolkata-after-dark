import { signToken } from "@kad/shared";
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "./db/connect";
import { fileTrash, media, memory } from "./db/schema";

export interface FileStore { put(key: string, body: Uint8Array, type: string): Promise<void>; get(key: string): Promise<{ body: Uint8Array; type: string } | null>; /** A key that ends in "/" removes everything below it. */ remove(key: string): Promise<void> }
/** Files live in R2, behind the Worker. Locally, Wrangler simulates R2 on disk. */
export function edgeStore(base: string, secret: string): FileStore {
  const call = async (method: string, key: string, body?: Uint8Array, type?: string) => fetch(`${base}/internal/files/${encodeURIComponent(key)}`, { method, cache: "no-store", headers: { "x-signature": await signToken(secret, "file", { method, key }, 60), ...(type ? { "content-type": type } : {}) }, ...(body ? { body: body as BodyInit } : {}) });
  const ok = (r: Response) => { if (!r.ok) throw new Error(`File store answered ${r.status}`); return r; };
  return {
    async put(key, body, type) { ok(await call("PUT", key, body, type)); },
    async get(key) { const r = await call("GET", key); if (r.status === 404) return null; ok(r); return { body: new Uint8Array(await r.arrayBuffer()), type: r.headers.get("content-type") ?? "" }; },
    async remove(key) { ok(await call("DELETE", key)); },
  };
}
export function memoryStore(): FileStore & { files: Map<string, { body: Uint8Array; type: string }> } {
  const files = new Map<string, { body: Uint8Array; type: string }>();
  return { files, async put(k, body, type) { files.set(k, { body, type }); }, async get(k) { return files.get(k) ?? null; }, async remove(k) { for (const f of [...files.keys()]) if (k.endsWith("/") ? f.startsWith(k) : f === k) files.delete(f); } };
}
export const uploadKey = (id: string) => `upload/${id}`;
export const NAMES = { photo: ["large.webp", "small.webp"], sound: ["sound"] } as const;

/**
 * Makes the public copies match the database: copied when a memory is live, removed when it is not.
 * Safe to run at any time and as often as needed, so a failed run is repaired by the next one.
 */
export async function syncFiles(db: Db, store: FileStore) {
  const live = sql`EXISTS (SELECT 1 FROM memory WHERE memory.media_id = ${media.id} AND memory.status = 'live')`;
  for (const f of await db.select().from(media).where(and(eq(media.published, true), sql`NOT ${live}`)).limit(50)) { await store.remove(`public/${f.id}/`); await db.update(media).set({ published: false }).where(eq(media.id, f.id)); }
  for (const f of await db.select().from(media).where(and(eq(media.published, false), eq(media.status, "ready"), live)).limit(50)) {
    // Marked first: if copying stops half way, the copies are still known about.
    await db.update(media).set({ published: true }).where(eq(media.id, f.id));
    try { for (const n of NAMES[f.kind]) { const x = await store.get(`private/${f.id}/${n}`); if (x) await store.put(`public/${f.id}/${n}`, x.body, x.type); } }
    catch (e) { await db.update(media).set({ published: false }).where(eq(media.id, f.id)); throw e; }
    const [m] = await db.select({ s: memory.status }).from(memory).where(eq(memory.mediaId, f.id));
    if (m?.s !== "live") { await store.remove(`public/${f.id}/`); await db.update(media).set({ published: false }).where(eq(media.id, f.id)); }
  }
  for (const f of await db.select().from(fileTrash).limit(50)) { await Promise.all([store.remove(`public/${f.mediaId}/`), store.remove(`private/${f.mediaId}/`), store.remove(uploadKey(f.mediaId))]); await db.delete(fileTrash).where(eq(fileTrash.mediaId, f.mediaId)); }
  // Uploads that were started and never used.
  const stale = await db.delete(media).where(and(sql`${media.createdAt} < now() - interval '1 day'`, sql`NOT EXISTS (SELECT 1 FROM memory WHERE memory.media_id = ${media.id})`)).returning({ mediaId: media.id });
  if (stale.length) await db.insert(fileTrash).values(stale).onConflictDoNothing();
}
