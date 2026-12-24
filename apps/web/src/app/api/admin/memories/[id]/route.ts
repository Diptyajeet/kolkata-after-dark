import { eq } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { memory, moderationEvent, pipelineStep } from "@/server/db/schema";
import { route } from "@/server/http";
import { decide, Refused } from "@/server/memories";
import { settle, startProcessing } from "@/server/services";
import { reportError } from "@/server/watch";
const reason = z.string().trim().min(3).max(300);
const input = z.discriminatedUnion("action", [z.object({ action: z.literal("approve") }), z.object({ action: z.literal("request_change"), reason }), z.object({ action: z.literal("reject"), reason }), z.object({ action: z.literal("feature"), on: z.boolean() }), z.object({ action: z.literal("retry") })]);
export const POST = route({ access: "admin", limit: ["admin", 600, 3600], input, async run({ db, person, input: i, params }) {
  const id = params.id!;
  if (i.action === "feature" || i.action === "retry") {
    await db.transaction(async (tx) => {
      const [m] = i.action === "feature" ? await tx.update(memory).set({ featured: i.on }).where(eq(memory.id, id)).returning({ id: memory.id }) : await tx.select({ id: memory.id }).from(memory).where(eq(memory.id, id));
      if (!m) throw new Refused("not_found");
      if (i.action === "retry") await tx.delete(pipelineStep).where(eq(pipelineStep.memoryId, id));
      await tx.insert(moderationEvent).values({ actor: person.id, action: i.action, target: id, detail: i.action === "feature" ? { on: i.on } : {} });
    });
    if (i.action === "retry") await startProcessing(id);
    return;
  }
  await decide(db, person.id, id, i);
  after(() => settle().catch((e) => reportError(e, { during: "settle" })));
} });
