import { SOUND_LIMIT_SECONDS } from "@kad/shared";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { media } from "@/server/db/schema";
import { fail, route } from "@/server/http";
const done = z.object({ seconds: z.number().positive().max(SOUND_LIMIT_SECONDS + 1).optional(), peaks: z.array(z.number().min(0).max(1)).max(120).optional() });
/** The browser says the file has been sent, with the waveform it measured. The pipeline checks the file itself. */
export const POST = route({ access: "person", limit: ["upload-done", 40, 3600], input: done, async run({ db, person, input, params }) {
  if (!z.uuid().safeParse(params.id).success) return fail("not_found");
  const r = await db.update(media).set({ status: "uploaded", seconds: input.seconds ?? null, peaks: input.peaks ?? null }).where(and(eq(media.id, params.id!), eq(media.userId, person.id), eq(media.status, "waiting"))).returning({ id: media.id });
  return r.length ? undefined : fail("not_found");
} });
