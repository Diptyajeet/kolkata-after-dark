import { eq } from "drizzle-orm";
import { after } from "next/server";
import { user } from "@/server/db/schema";
import { route } from "@/server/http";
import { deleteAccountData, ownMemories } from "@/server/memories";
import { settle, store } from "@/server/services";
import { reportError } from "@/server/watch";
/** Everything kept about the person, with their files, in one JSON download. */
export const GET = route({ access: "person", limit: ["export", 5, 3600], async run({ db, person }) {
  const rows = await ownMemories(db, person.id), files = store();
  const memories = await Promise.all(rows.map(async ({ memory: m, mediaKind, mediaStatus, seconds }) => { const f = m.mediaId && mediaStatus === "ready" ? await files.get(`private/${m.mediaId}/${mediaKind === "photo" ? "large.webp" : "sound"}`) : null; return { id: m.id, title: m.title, text: m.body, place: m.place, year: m.year, feeling: m.feeling, language: m.language, shownName: m.displayName, anchor: m.anchorId, status: m.status, reason: m.reason, created: m.createdAt, changed: m.updatedAt, file: f ? { type: f.type, seconds, base64: Buffer.from(f.body).toString("base64") } : null }; }));
  return new Response(JSON.stringify({ exported: new Date().toISOString(), account: { name: person.name, email: person.email }, memories }, null, 2), { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="kolkata-after-dark.json"', "cache-control": "no-store" } });
} });
export const DELETE = route({ access: "person", limit: ["delete-account", 5, 3600], async run({ db, person }) { await deleteAccountData(db, person.id); await db.delete(user).where(eq(user.id, person.id)); after(() => settle().catch((e) => reportError(e))); } });
