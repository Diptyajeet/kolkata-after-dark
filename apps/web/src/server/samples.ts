import { and, eq, sql } from "drizzle-orm";
import { ANCHOR_BY_ID } from "@kad/shared";
import type { Db } from "./db/connect";
import { district, memory, moderationEvent, outbox, thread, threadMemory } from "./db/schema";
import { SAMPLES, THREADS } from "./samples-data";
import { searchFields } from "./search-text";

export const sampleId = (anchor: string) => `sample-${anchor}`;

/** Adds the sample collection once. It is not added again after someone removes it. */
export async function addSamples(db: Db) {
  const [done] = await db.select({ id: moderationEvent.id }).from(moderationEvent).where(eq(moderationEvent.action, "samples_added")).limit(1);
  if (done) return 0;
  return db.transaction(async (tx) => {
    let n = 0;
    for (const [i, [anchorId, title, body, place, year, feeling, displayName, language]] of SAMPLES.entries()) {
      const a = ANCHOR_BY_ID.get(anchorId);
      if (!a) throw new Error(`Unknown anchor ${anchorId}`);
      const at = new Date(Date.UTC(2026, 0, 1) - i * 3_600_000);
      await tx.insert(memory).values({ id: sampleId(anchorId), districtId: a.district, anchorId, sample: true, status: "live", title, body, place, year, feeling, displayName, language, createdAt: at, liveAt: at, ...searchFields({ title, body, place, year, feeling, displayName }) });
      n++;
    }
    for (const t of THREADS) {
      await tx.insert(thread).values({ id: t.id, titleEn: t.en, titleBn: t.bn });
      await tx.insert(threadMemory).values(t.anchors.map((a, position) => ({ threadId: t.id, memoryId: sampleId(a), position })));
    }
    await tx.insert(moderationEvent).values({ actor: "system", action: "samples_added", target: "samples", detail: { count: n } });
    return n;
  });
}

/** Removes every sample, and tells open browsers through the outbox. */
export async function removeSamples(db: Db) {
  return db.transaction(async (tx) => {
    const gone = await tx.delete(memory).where(and(eq(memory.sample, true))).returning({ id: memory.id, districtId: memory.districtId });
    for (const m of gone) {
      const [d] = await tx.update(district).set({ seq: sql`${district.seq} + 1` }).where(eq(district.id, m.districtId)).returning({ seq: district.seq });
      await tx.insert(outbox).values({ districtId: m.districtId, seq: d!.seq, payload: { type: "out", seq: d!.seq, district: m.districtId, id: m.id } });
    }
    await tx.delete(thread).where(sql`NOT EXISTS (SELECT 1 FROM thread_memory tm WHERE tm.thread_id = ${thread.id})`);
    await tx.insert(moderationEvent).values({ actor: "system", action: "samples_removed", target: "samples", detail: { count: gone.length } });
    return gone.length;
  });
}
