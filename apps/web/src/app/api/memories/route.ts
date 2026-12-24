import { memoryInput } from "@kad/shared";
import { sql, eq, and } from "drizzle-orm";
import { after } from "next/server";
import { memory } from "@/server/db/schema";
import { route } from "@/server/http";
import { createMemory, Refused } from "@/server/memories";
import { startProcessing } from "@/server/services";
import { reportError } from "@/server/watch";
export const POST = route({ access: "person", limit: ["write", 20, 3600], input: memoryInput, async run({ db, person, input }) {
  const [n] = await db.select({ n: sql<number>`count(*)::int` }).from(memory).where(and(eq(memory.userId, person.id), sql`${memory.status} IN ('received','checking')`));
  if (n!.n >= 10) throw new Refused("too_many");
  const id = await createMemory(db, person.id, input);
  after(() => startProcessing(id).catch((e) => reportError(e, { during: "startProcessing" })));
  return { id };
} });
