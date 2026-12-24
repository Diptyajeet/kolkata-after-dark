import { eq } from "drizzle-orm";
import { z } from "zod";
import { moderationEvent, session, user } from "@/server/db/schema";
import { route } from "@/server/http";
import { Refused } from "@/server/memories";
/** Blocking ends every session at once. */
export const POST = route({ access: "admin", limit: ["admin", 600, 3600], input: z.object({ blocked: z.boolean() }), async run({ db, person, input, params }) {
  if (params.id === person.id) throw new Refused("not_allowed");
  await db.transaction(async (tx) => {
    const r = await tx.update(user).set({ blocked: input.blocked }).where(eq(user.id, params.id!)).returning({ id: user.id }); if (!r.length) throw new Refused("not_found");
    if (input.blocked) await tx.delete(session).where(eq(session.userId, params.id!));
    await tx.insert(moderationEvent).values({ actor: person.id, action: input.blocked ? "block" : "unblock", target: params.id! });
  });
} });
