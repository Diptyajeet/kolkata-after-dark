import { and, asc, desc, eq, inArray, isNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { ANCHOR_BY_ID, canMove, fuse, PUBLIC_STATUS, tokenize, type CityEvent, type DistrictId, type Lantern, type MemoryInput, type Status } from "@kad/shared";
import type { Db } from "./db/connect";
import { anchor, district, fileTrash, media, memory, moderationEvent, outbox, pipelineStep, report, thread, threadMemory } from "./db/schema";
import { searchFields } from "./search-text";

export class Refused extends Error {
  constructor(readonly code: "not_found" | "taken" | "not_allowed" | "not_ready" | "too_many") { super(code); }
}
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");

/* ---------- Public reading. Every query in this block goes through `isPublic`. ---------- */
const isPublic = eq(memory.status, PUBLIC_STATUS);
const publicFields = {
  id: memory.id, district: memory.districtId, anchorId: memory.anchorId, sample: memory.sample, featured: memory.featured, title: memory.title, body: memory.body, place: memory.place,
  year: memory.year, feeling: memory.feeling, language: memory.language, displayName: memory.displayName, liveAt: memory.liveAt,
  mediaId: media.id, mediaKind: media.kind, width: media.width, height: media.height, seconds: media.seconds, peaks: media.peaks,
};
const readyMedia = and(eq(media.id, memory.mediaId), eq(media.status, "ready"));
const publicRows = (db: Db | Tx, where?: SQL) => db.select(publicFields).from(memory).leftJoin(media, readyMedia).where(and(isPublic, where)).$dynamic();
export type PublicMemory = Awaited<ReturnType<typeof publicRows>>[number];

export function toLantern(m: { id: string; anchorId: string; title: string; sample: boolean; mediaKind: "photo" | "sound" | null }): Lantern {
  const a = ANCHOR_BY_ID.get(m.anchorId)!;
  return { id: m.id, anchorId: a.id, x: a.x, y: a.y, z: a.z, title: m.title, kind: m.mediaKind ?? "text", sample: m.sample };
}

/** Lanterns of a district with the event number they are true for, read together. */
export async function cityOf(db: Db, id: DistrictId) {
  return db.transaction(async (tx) => {
    const [d] = await tx.select({ seq: district.seq }).from(district).where(eq(district.id, id));
    return { seq: d?.seq ?? 0, lanterns: (await publicRows(tx, eq(memory.districtId, id)).orderBy(asc(memory.id)).limit(5000)).map(toLantern) };
  }, { isolationLevel: "repeatable read" });
}
/** Lanterns inside a square, through the index on the anchor's point. */
export async function lanternsNear(db: Db, x: number, z: number, reach: number) {
  const box = sql`box(point(${x - reach}, ${z - reach}), point(${x + reach}, ${z + reach}))`;
  const inside = db.select({ id: anchor.id }).from(anchor).where(sql`${anchor.pos} <@ ${box}`);
  return (await publicRows(db, inArray(memory.anchorId, inside)).limit(2000)).map(toLantern);
}
export async function publicMemory(db: Db, id: string) { return (await publicRows(db, eq(memory.id, id)).limit(1))[0] ?? null; }
export async function publicList(db: Db, o: { page: number; size: number; district?: string; language?: string }) {
  const where = and(o.district ? eq(memory.districtId, o.district) : undefined, o.language ? eq(memory.language, o.language as "en") : undefined);
  const [items, [n]] = await Promise.all([
    publicRows(db, where).orderBy(desc(memory.featured), desc(memory.liveAt), asc(memory.id)).limit(o.size).offset(o.page * o.size),
    db.select({ n: sql<number>`count(*)::int` }).from(memory).where(and(isPublic, where)),
  ]);
  return { items, total: n?.n ?? 0 };
}
/** The next and previous memories by distance through the city. */
export async function neighbours(db: Db, m: { id: string; anchorId: string; district: string }) {
  const rows = await publicRows(db, eq(memory.districtId, m.district));
  const along = (id: string) => { const a = ANCHOR_BY_ID.get(id)!; return m.district === "college-street" ? a.x : -a.z; };
  rows.sort((a, b) => along(a.anchorId) - along(b.anchorId) || (a.id < b.id ? -1 : 1));
  const i = rows.findIndex((r) => r.id === m.id), n = rows.length;
  const pick = (k: number) => (n > 1 && i >= 0 ? { id: rows[(i + k + n) % n]!.id, title: rows[(i + k + n) % n]!.title } : null);
  return { previous: pick(-1), next: pick(1) };
}
export async function publicThreads(db: Db) {
  const rows = await db.select({ id: thread.id, titleEn: thread.titleEn, titleBn: thread.titleBn, memoryId: memory.id, title: memory.title, anchorId: memory.anchorId, language: memory.language }).from(thread)
    .innerJoin(threadMemory, eq(threadMemory.threadId, thread.id)).innerJoin(memory, and(eq(memory.id, threadMemory.memoryId), isPublic)).orderBy(asc(thread.createdAt), asc(thread.id), asc(threadMemory.position));
  const out = new Map<string, { id: string; titleEn: string; titleBn: string; memories: { id: string; title: string; anchorId: string; language: string }[] }>();
  for (const r of rows) {
    if (!out.has(r.id)) out.set(r.id, { id: r.id, titleEn: r.titleEn, titleBn: r.titleBn, memories: [] });
    out.get(r.id)!.memories.push({ id: r.memoryId, title: r.title, anchorId: r.anchorId, language: r.language });
  }
  return [...out.values()];
}
export type Embedder = (text: string) => Promise<number[]>;
/** Whole words, then close spellings, then meaning when a model is set. Lists are joined by rank. */
export async function searchPublic(db: Db, query: string, embed: Embedder | null, limit = 40): Promise<PublicMemory[]> {
  const words = tokenize(query).slice(0, 12);
  if (!words.length) return [];
  const list = async (match: SQL, order: SQL) => (await db.select({ id: memory.id }).from(memory).where(and(isPublic, match)).orderBy(order, asc(memory.id)).limit(limit)).map((r) => r.id);
  const q = sql`to_tsquery('simple', ${words.map((w) => `'${w.replace(/'/g, "''")}':*`).join(" | ")})`;
  const text = words.join(" ");
  const lists = [
    list(sql`${memory.searchWords} @@ ${q}`, sql`ts_rank(${memory.searchWords}, ${q}) DESC`),
    list(sql`word_similarity(${text}, ${memory.searchText}) > 0.45`, sql`word_similarity(${text}, ${memory.searchText}) DESC`),
    // The name of a thread finds the memories on it.
    db.select({ id: memory.id }).from(threadMemory).innerJoin(thread, eq(thread.id, threadMemory.threadId)).innerJoin(memory, eq(memory.id, threadMemory.memoryId)).where(and(isPublic, or(...words.map((w) => sql`position(${w} in lower(normalize(${thread.titleEn} || ' ' || ${thread.titleBn}, NFC))) > 0`)))).orderBy(asc(threadMemory.position)).limit(limit).then((r) => [...new Set(r.map((x) => x.id))]),
  ];
  if (embed) lists.push(embed(query).then((v) => { const near = sql`${memory.embedding} <=> ${JSON.stringify(v)}::vector`; return list(sql`${near} < 0.6`, near); }).catch(() => []));
  const ids = fuse(await Promise.all(lists)).slice(0, limit);
  if (!ids.length) return [];
  const rows = new Map((await publicRows(db, inArray(memory.id, ids))).map((r) => [r.id, r]));
  return ids.flatMap((id) => rows.get(id) ?? []);
}
/** Anchors that a new lantern may use. */
export async function takenAnchors(db: Db) { return (await db.select({ id: memory.anchorId }).from(memory).where(ne(memory.status, "rejected"))).map((r) => r.id); }

/* ---------- Writing ---------- */
async function publish(tx: Tx, districtId: string, make: (seq: number) => CityEvent) {
  const [d] = await tx.update(district).set({ seq: sql`${district.seq} + 1` }).where(eq(district.id, districtId)).returning({ seq: district.seq });
  await tx.insert(outbox).values({ districtId, seq: d!.seq, payload: make(d!.seq) });
}
const isTaken = (e: unknown): boolean => { for (let x = e as { code?: string; cause?: unknown } | undefined; x; x = x.cause as typeof x) if (x.code === "23505") return true; return false; };
async function lock(tx: Tx, id: string) {
  const [m] = await tx.select().from(memory).where(eq(memory.id, id)).for("update");
  if (!m) throw new Refused("not_found");
  return m;
}
async function lockOwn(tx: Tx, userId: string, id: string) { const m = await lock(tx, id); if (m.userId !== userId) throw new Refused("not_found"); return m; }

/** The only way a status changes. Leaving "live" always sends an event that puts the lantern out. */
async function move(tx: Tx, m: typeof memory.$inferSelect, to: Status, set: Partial<typeof memory.$inferInsert> = {}) {
  if (!canMove(m.status, to)) throw new Refused("not_allowed");
  await tx.update(memory).set({ reason: null, ...set, status: to, updatedAt: new Date(), ...(to === "live" ? { liveAt: new Date() } : {}) }).where(eq(memory.id, m.id));
  if (to === "live") {
    const [f] = m.mediaId ? await tx.select({ kind: media.kind }).from(media).where(and(eq(media.id, m.mediaId), eq(media.status, "ready"))) : [];
    await publish(tx, m.districtId, (seq) => ({ type: "lit", seq, district: m.districtId, lantern: toLantern({ ...m, mediaKind: f?.kind ?? null }) }));
  } else if (m.status === "live") await publish(tx, m.districtId, (seq) => ({ type: "out", seq, district: m.districtId, id: m.id }));
}

async function claimMedia(tx: Tx, userId: string, id: string | null) {
  if (!id) return;
  const [f] = await tx.select().from(media).where(and(eq(media.id, id), eq(media.userId, userId)));
  if (!f) throw new Refused("not_found");
  if (f.status === "waiting") throw new Refused("not_ready");
}
const inputFields = (i: MemoryInput) => ({ anchorId: i.anchorId, title: i.title, body: i.text, place: i.place, year: i.year, feeling: i.feeling, language: i.language, displayName: i.displayName || null, mediaId: i.mediaId });
const districtOf = (anchorId: string) => { const a = ANCHOR_BY_ID.get(anchorId); if (!a) throw new Refused("not_found"); return a.district; };

export async function createMemory(db: Db, userId: string, input: MemoryInput): Promise<string> {
  const id = newId(), districtId = districtOf(input.anchorId);
  try {
    await db.transaction(async (tx) => { await claimMedia(tx, userId, input.mediaId); await tx.insert(memory).values({ id, districtId, userId, status: "received", ...inputFields(input) }); });
  } catch (e) { if (isTaken(e)) throw new Refused("taken"); throw e; }
  return id;
}
/** An edit always goes back to be checked, even when the memory was live. */
export async function editMemory(db: Db, userId: string, id: string, input: MemoryInput) {
  const districtId = districtOf(input.anchorId);
  try {
    await db.transaction(async (tx) => {
      const m = await lockOwn(tx, userId, id);
      await claimMedia(tx, userId, input.mediaId);
      if (m.mediaId && m.mediaId !== input.mediaId) { await tx.update(memory).set({ mediaId: null }).where(eq(memory.id, id)); await dropMedia(tx, eq(media.id, m.mediaId)); }
      await tx.delete(pipelineStep).where(eq(pipelineStep.memoryId, id));
      await move(tx, m, "received", { ...inputFields(input), districtId, checks: [] });
    });
  } catch (e) { if (isTaken(e)) throw new Refused("taken"); throw e; }
}
export const hideMemory = (db: Db, userId: string, id: string) => db.transaction(async (tx) => move(tx, await lockOwn(tx, userId, id), "hidden"));
/** Showing it again is a new request, so it is checked again. */
export const unhideMemory = (db: Db, userId: string, id: string) => db.transaction(async (tx) => { await lockOwn(tx, userId, id).then((m) => move(tx, m, "received")); await tx.delete(pipelineStep).where(eq(pipelineStep.memoryId, id)); });
/** The files are deleted by `syncFiles`, from the list written here. */
export async function deleteMemory(db: Db, userId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const m = await lockOwn(tx, userId, id);
    if (m.status === "live") await publish(tx, m.districtId, (seq) => ({ type: "out", seq, district: m.districtId, id }));
    await tx.delete(memory).where(eq(memory.id, id));
    if (m.mediaId) await dropMedia(tx, eq(media.id, m.mediaId));
  });
}
const dropMedia = async (tx: Tx, which: SQL) => { const gone = await tx.delete(media).where(which).returning({ mediaId: media.id }); if (gone.length) await tx.insert(fileTrash).values(gone).onConflictDoNothing(); };
export async function deleteAccountData(db: Db, userId: string): Promise<void> {
  const own = await db.select({ id: memory.id }).from(memory).where(eq(memory.userId, userId));
  for (const m of own) await deleteMemory(db, userId, m.id);
  await db.transaction((tx) => dropMedia(tx, eq(media.userId, userId)));
}
export const ownMemories = (db: Db, userId: string) => db.select({ memory, mediaKind: media.kind, mediaStatus: media.status, peaks: media.peaks, seconds: media.seconds }).from(memory).leftJoin(media, eq(media.id, memory.mediaId)).where(eq(memory.userId, userId)).orderBy(desc(memory.createdAt));
export const ownMemory = async (db: Db, userId: string, id: string) => (await db.select().from(memory).where(and(eq(memory.id, id), eq(memory.userId, userId))))[0] ?? null;

/* ---------- Moderation. Each action and its log entry are saved together. ---------- */
export type Decision = { action: "approve" } | { action: "request_change" | "reject"; reason: string };
export async function decide(db: Db, actor: string, id: string, d: Decision) {
  await db.transaction(async (tx) => {
    const m = await lock(tx, id);
    if (d.action === "approve" && m.mediaId) {
      const [f] = await tx.select({ s: media.status }).from(media).where(eq(media.id, m.mediaId));
      if (f?.s !== "ready") throw new Refused("not_ready");
    }
    await move(tx, m, d.action === "approve" ? "live" : d.action === "reject" ? "rejected" : "needs_change", d.action === "approve" ? {} : { reason: d.reason });
    if (d.action !== "approve") await tx.update(report).set({ status: "closed" }).where(eq(report.memoryId, id));
    await tx.insert(moderationEvent).values({ actor, action: d.action, target: id, detail: d.action === "approve" ? {} : { reason: d.reason } });
  });
}
/** Called by the pipeline once every step has finished. */
export const readyForReview = (db: Db, id: string) => db.transaction(async (tx) => { const m = await lock(tx, id); if (m.status === "received") await move(tx, m, "checking"); });
export const refreshSearch = (m: typeof memory.$inferSelect) => searchFields(m);

/* ---------- Outbox ---------- */
/** Sends waiting events. Sending twice is harmless, because receivers ignore numbers they have seen. */
export async function flushOutbox(db: Db, send: (events: CityEvent[]) => Promise<void>, limit = 100): Promise<{ sent: number; failed: number }> {
  const rows = await db.select().from(outbox).where(and(isNull(outbox.sentAt), lte(outbox.nextAt, sql`now()`))).orderBy(asc(outbox.districtId), asc(outbox.seq)).limit(limit);
  const groups = new Map<string, typeof rows>();
  for (const r of rows) groups.set(r.districtId, [...(groups.get(r.districtId) ?? []), r]);
  let sent = 0, failed = 0;
  for (const group of groups.values()) {
    const ids = group.map((r) => r.id);
    try { await send(group.map((r) => r.payload)); await db.update(outbox).set({ sentAt: sql`now()` }).where(inArray(outbox.id, ids)); sent += ids.length; }
    catch { await db.update(outbox).set({ attempts: sql`${outbox.attempts} + 1`, nextAt: sql`now() + least(300, power(2, ${outbox.attempts} + 1)) * interval '1 second'` }).where(inArray(outbox.id, ids)); failed += ids.length; }
  }
  return { sent, failed };
}
