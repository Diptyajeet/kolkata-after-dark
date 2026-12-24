import { eq } from "drizzle-orm";
import { z } from "zod";
import { media } from "@/server/db/schema";
import { NAMES } from "@/server/files";
import { fail, route } from "@/server/http";
import { store } from "@/server/services";
/** A private look at a file before it is public, for its owner and for moderators. */
export const GET = route({ access: "person", limit: ["preview", 300, 60], async run({ db, person, params }) {
  if (!z.uuid().safeParse(params.id).success) return fail("not_found");
  const [f] = await db.select().from(media).where(eq(media.id, params.id!));
  if (!f || (f.userId !== person.id && !person.admin) || f.status !== "ready" || !(NAMES[f.kind] as readonly string[]).includes(params.name!)) return fail("not_found");
  const x = await store().get(`private/${f.id}/${params.name}`); if (!x) return fail("not_found");
  return new Response(x.body as BodyInit, { headers: { "content-type": x.type, "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox" } });
} });
