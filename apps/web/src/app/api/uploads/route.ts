import { randomUUID } from "node:crypto";
import { signToken, uploadRequest } from "@kad/shared";
import { media } from "@/server/db/schema";
import { env } from "@/server/env";
import { uploadKey } from "@/server/files";
import { route } from "@/server/http";
/** Gives a link for one file of exactly this size and type. The browser sends the file straight to the Worker. */
export const POST = route({ access: "person", limit: ["upload", 20, 3600], input: uploadRequest, async run({ db, person, input }) {
  const id = randomUUID(); await db.insert(media).values({ id, userId: person.id, kind: input.kind, bytes: input.bytes, mime: input.type });
  return { id, url: `${env.edgeUrl}/upload/${await signToken(env.internalSecret, "upload", { key: uploadKey(id), type: input.type, bytes: input.bytes }, 300)}` };
} });
