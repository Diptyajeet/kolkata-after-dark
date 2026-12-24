import { eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { memory, moderationEvent, thread, threadMemory } from "@/server/db/schema";
import { fail, route } from "@/server/http";
const input = z.object({ titleEn: z.string().trim().min(1).max(60), titleBn: z.string().trim().min(1).max(60), memories: z.array(z.string().max(40)).max(60) });
/** Saves the whole thread: its names and its memories in order. */
export const PUT = route({ access: "admin", limit: ["admin", 600, 3600], input, async run({ db, person, input: i, params }) {
  const id = params.id!, wanted = [...new Set(i.memories)]; if (!/^[a-z0-9-]{2,40}$/.test(id)) return fail("bad_input");
  await db.transaction(async (tx) => {
    const known = wanted.length ? new Set((await tx.select({ id: memory.id }).from(memory).where(inArray(memory.id, wanted))).map((m) => m.id)) : new Set<string>();
    await tx.insert(thread).values({ id, titleEn: i.titleEn, titleBn: i.titleBn }).onConflictDoUpdate({ target: thread.id, set: { titleEn: sql`excluded.title_en`, titleBn: sql`excluded.title_bn` } });
    await tx.delete(threadMemory).where(eq(threadMemory.threadId, id));
    const rows = wanted.filter((m) => known.has(m)).map((memoryId, position) => ({ threadId: id, memoryId, position })); if (rows.length) await tx.insert(threadMemory).values(rows);
    await tx.insert(moderationEvent).values({ actor: person.id, action: "save_thread", target: id, detail: { count: rows.length } });
  });
} });
export const DELETE = route({ access: "admin", limit: ["admin", 600, 3600], async run({ db, person, params }) { await db.transaction(async (tx) => { await tx.delete(thread).where(eq(thread.id, params.id!)); await tx.insert(moderationEvent).values({ actor: person.id, action: "delete_thread", target: params.id! }); }); } });
