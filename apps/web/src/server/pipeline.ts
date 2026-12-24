import { and, eq, ne, sql } from "drizzle-orm";
import { MAX_ATTEMPTS, PHOTO_LIMIT_BYTES, SOUND_LIMIT_BYTES, SOUND_LIMIT_SECONDS, sniff, type Step } from "@kad/shared";
import type { Db } from "./db/connect";
import { media, memory, pipelineStep, type Check } from "./db/schema";
import { uploadKey, type FileStore } from "./files";
import { readyForReview, type Embedder } from "./memories";
import { searchFields } from "./search-text";

/** Trying again cannot help: the file itself is wrong. */
export class BadFile extends Error {}
/** The memory was deleted while it was being processed. */
export class Gone extends Error {}
type Tools = { db: Db; store: FileStore; embed: Embedder | null };
type Row = typeof memory.$inferSelect;

/** Simple signs that help a person sort the queue. None of them decides anything. */
export function automaticChecks(m: Pick<Row, "title" | "body" | "displayName">, twin: boolean): Check[] {
  const text = `${m.title}\n${m.body}\n${m.displayName ?? ""}`, out: Check[] = [], add = (name: string, note: string) => out.push({ name, note });
  if (/https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|in|io|shop|xyz)\b/i.test(text)) add("link", "Contains a web address");
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) add("email", "Contains an email address");
  if (/(?:[+(]?[\d০-৯][\s().-]?){9,}/.test(text)) add("phone", "May contain a phone number");
  if (/(.)\1{7,}/u.test(text) || (text.length > 40 && text === text.toUpperCase() && /[A-Z]/.test(text))) add("shouting", "Repeated letters or all capitals");
  if (/\b(kill|rape|bomb|slut|whore|terrorist|nazi)\w*\b/i.test(text)) add("language", "Contains a word that needs a careful look");
  if (/\b(whatsapp|telegram|discount|buy now|loan|crypto|casino)\b/i.test(text)) add("advert", "Reads like an advert");
  if (twin) add("copy", "Same words as another memory");
  return out;
}

const work: Record<Step, (t: Tools, m: Row) => Promise<void>> = {
  async verify({ db, store }, m) {
    if (!m.mediaId) return;
    const [f] = await db.select().from(media).where(eq(media.id, m.mediaId)); if (!f) throw new Gone(); if (f.status === "ready") return;
    const file = await store.get(uploadKey(f.id)); if (!file) throw new BadFile("The file did not arrive");
    const type = sniff(file.body);
    if (!type || !type.startsWith(f.kind === "photo" ? "image/" : "audio/")) throw new BadFile("This is not a photo or sound we can read");
    if (file.body.byteLength > (f.kind === "photo" ? PHOTO_LIMIT_BYTES : SOUND_LIMIT_BYTES)) throw new BadFile("The file is too large");
    await db.update(media).set({ mime: type }).where(eq(media.id, f.id));
  },
  async sizes({ db, store }, m) {
    if (!m.mediaId) return;
    const [f] = await db.select().from(media).where(eq(media.id, m.mediaId)); if (!f) throw new Gone(); if (f.kind !== "photo" || f.status === "ready") return;
    const file = await store.get(uploadKey(f.id)); if (!file) throw new BadFile("The file did not arrive");
    const { default: sharp } = await import("sharp");
    let large, small;
    try {
      // Turned upright and written again from pixels. Sharp leaves out location and all other hidden data.
      const base = sharp(file.body, { limitInputPixels: 50_000_000, failOn: "error" }).rotate();
      [large, small] = await Promise.all([1600, 480].map((width) => base.clone().resize({ width, height: width, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true })));
    } catch { throw new BadFile("The photo could not be read"); }
    await store.put(`private/${f.id}/large.webp`, large!.data, "image/webp"); await store.put(`private/${f.id}/small.webp`, small!.data, "image/webp");
    await db.update(media).set({ width: large!.info.width, height: large!.info.height }).where(eq(media.id, f.id));
  },
  async waveform({ db, store }, m) {
    if (!m.mediaId) return;
    const [f] = await db.select().from(media).where(eq(media.id, m.mediaId)); if (!f) throw new Gone();
    if (f.kind === "sound" && f.status !== "ready") {
      if (!f.peaks?.length || !f.seconds || f.seconds > SOUND_LIMIT_SECONDS + 1) throw new BadFile("The sound is longer than a minute or could not be read");
      const file = await store.get(uploadKey(f.id)); if (!file) throw new BadFile("The file did not arrive");
      await store.put(`private/${f.id}/sound`, file.body, f.mime);
    }
    await db.update(media).set({ status: "ready" }).where(eq(media.id, f.id)); await store.remove(uploadKey(f.id));
  },
  async checks({ db }, m) {
    const [twin] = await db.select({ id: memory.id }).from(memory).where(and(eq(memory.body, m.body), ne(memory.id, m.id))).limit(1);
    await db.update(memory).set({ checks: automaticChecks(m, !!twin) }).where(eq(memory.id, m.id));
  },
  async search({ db, embed }, m) {
    const embedding = embed ? await embed(`${m.title}\n${m.body}\n${m.place}`) : null;
    await db.update(memory).set({ ...searchFields(m), embedding }).where(eq(memory.id, m.id));
  },
  async queue({ db }, m) { await readyForReview(db, m.id); },
};

/** Runs one step. Finished steps are skipped, so a repeat changes nothing. */
export async function runStep(t: Tools, memoryId: string, step: Step): Promise<void> {
  const [m] = await t.db.select().from(memory).where(eq(memory.id, memoryId)); if (!m) throw new Gone();
  const at = and(eq(pipelineStep.memoryId, memoryId), eq(pipelineStep.step, step));
  const [row] = await t.db.insert(pipelineStep).values({ memoryId, step, status: "running", attempts: 1 }).onConflictDoUpdate({ target: [pipelineStep.memoryId, pipelineStep.step], set: { attempts: sql`CASE WHEN ${pipelineStep.status} = 'done' THEN ${pipelineStep.attempts} ELSE ${pipelineStep.attempts} + 1 END`, updatedAt: sql`now()` } }).returning();
  if (row!.status === "done") return;
  try { await work[step](t, m); await t.db.update(pipelineStep).set({ status: "done", error: null, updatedAt: sql`now()` }).where(at); }
  catch (e) {
    if (e instanceof Gone) throw e;
    const final = e instanceof BadFile || row!.attempts >= MAX_ATTEMPTS;
    await t.db.update(pipelineStep).set({ status: final ? "gave_up" : "failed", error: String((e as Error).message).slice(0, 300), updatedAt: sql`now()` }).where(at);
    if (e instanceof BadFile && m.mediaId) await t.db.update(media).set({ status: "failed" }).where(eq(media.id, m.mediaId));
    throw e;
  }
}
