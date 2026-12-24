import { eq } from "drizzle-orm";
import { moderationEvent, report } from "@/server/db/schema";
import { route } from "@/server/http";
import { Refused } from "@/server/memories";
export const DELETE = route({ access: "admin", limit: ["admin", 600, 3600], async run({ db, person, params }) {
  await db.transaction(async (tx) => { const [r] = await tx.update(report).set({ status: "closed" }).where(eq(report.id, params.id!)).returning(); if (!r) throw new Refused("not_found"); await tx.insert(moderationEvent).values({ actor: person.id, action: "close_report", target: r.memoryId, detail: { report: r.id } }); });
} });
