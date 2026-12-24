import { z } from "zod";
import { report } from "@/server/db/schema";
import { callerHash, fail, route } from "@/server/http";
import { newId, publicMemory } from "@/server/memories";
export const POST = route({ access: "anyone", limit: ["report", 10, 3600], input: z.object({ memoryId: z.string().max(40), reason: z.enum(["private", "untrue", "hurtful", "rights", "other"]), detail: z.string().trim().max(500) }), async run({ db, request, person, input }) {
  if (!(await publicMemory(db, input.memoryId))) return fail("not_found");
  await db.insert(report).values({ id: newId(), ...input, reporter: person?.id ?? callerHash(request) }).onConflictDoNothing();
} });
