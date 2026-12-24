import { sql } from "drizzle-orm";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ANCHORS, STEPS, type MemoryInput } from "@kad/shared";
import { connect, migrate, type Connection } from "@/server/db/connect";
import { media, pipelineStep, user } from "@/server/db/schema";
import { memoryStore, syncFiles, uploadKey } from "@/server/files";
import { createMemory, decide, deleteMemory, hideMemory, ownMemory } from "@/server/memories";
import { automaticChecks, BadFile, Gone, runStep } from "@/server/pipeline";

let c: Connection, store: ReturnType<typeof memoryStore>;
const file = "00000000-0000-4000-8000-000000000001";
const input = (mediaId: string | null): MemoryInput => ({ title: "Rain", text: "On the bridge", place: "Howrah", year: null, feeling: null, language: "en", anchorId: ANCHORS[0]!.id, displayName: null, ownsContent: true, peopleAgreed: true, mediaId });
const all = async (id: string) => { for (const s of STEPS) await runStep({ db: c.db, store, embed: null }, id, s); };
beforeAll(async () => { c = await connect({ url: process.env.TEST_DATABASE_URL ?? null }); await migrate(c.db, path.resolve(import.meta.dirname, "../src/server/db/migrations")); }, 60_000);
afterAll(() => c.close());
beforeEach(async () => { store = memoryStore(); await c.db.execute(sql`TRUNCATE "user", memory, media, file_trash, outbox, pipeline_step CASCADE`); await c.db.insert(user).values({ id: "u1", name: "One", email: "one@test" }); });
async function withUpload(body: Uint8Array, kind: "photo" | "sound" = "photo") { await c.db.insert(media).values({ id: file, userId: "u1", kind, status: "uploaded", mime: "image/jpeg", bytes: body.byteLength } as never); await store.put(uploadKey(file), body, "image/jpeg"); return createMemory(c.db, "u1", input(file)); }

describe("processing", () => {
  it("removes location and camera details, turns the photo upright and publishes only while live", async () => {
    const photo = await sharp({ create: { width: 40, height: 20, channels: 3, background: "#a63" } }).withExif({ IFD0: { Make: "SECRETCAM" }, IFD3: { GPSLatitude: "22/1 34/1 0/1" } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    expect((await sharp(photo).metadata()).exif).toBeDefined();
    const id = await withUpload(photo); await all(id); await all(id);
    const out = store.files.get(`private/${file}/large.webp`)!, meta = await sharp(out.body).metadata();
    expect([meta.width, meta.height, meta.exif, meta.xmp]).toEqual([20, 40, undefined, undefined]);
    expect(store.files.has(uploadKey(file))).toBe(false); expect((await ownMemory(c.db, "u1", id))!.status).toBe("checking");
    const open = () => [...store.files.keys()].filter((k) => k.startsWith("public/")).length;
    await syncFiles(c.db, store); expect(open()).toBe(0);
    await decide(c.db, "admin", id, { action: "approve" }); await syncFiles(c.db, store); expect(open()).toBe(2);
    await hideMemory(c.db, "u1", id); await syncFiles(c.db, store); expect(open()).toBe(0);
    await deleteMemory(c.db, "u1", id); await syncFiles(c.db, store); expect(store.files.size).toBe(0);
  });
  it("stops at once for a file that is not a photo, and counts the reason", async () => {
    const id = await withUpload(new TextEncoder().encode("<script>alert(1)</script>"));
    await expect(runStep({ db: c.db, store, embed: null }, id, "verify")).rejects.toBeInstanceOf(BadFile);
    expect((await c.db.select().from(pipelineStep))[0]).toMatchObject({ status: "gave_up", attempts: 1 });
  });
  it("tries again after a failure outside, then continues", async () => {
    const id = await createMemory(c.db, "u1", input(null)); let down = true;
    const embed = async () => { if (down) throw new Error("model is down"); return Array<number>(1024).fill(0.1); };
    await expect(runStep({ db: c.db, store, embed }, id, "search")).rejects.toThrow("model is down"); down = false;
    await runStep({ db: c.db, store, embed }, id, "search"); expect((await c.db.select().from(pipelineStep))[0]).toMatchObject({ status: "done", attempts: 2, error: null });
  });
  it("gives up quietly when the memory was deleted", async () => { await expect(runStep({ db: c.db, store, embed: null }, "gone", "checks")).rejects.toBeInstanceOf(Gone); });
  it("marks links, contact details and Bengali phone numbers, and leaves ordinary memories alone", () => {
    const names = (body: string) => automaticChecks({ title: "x", body, displayName: null }, false).map((x) => x.name);
    expect(names("see www.shop.com or a@b.com")).toEqual(["link", "email"]); expect(names("ফোন ৯৮৩০১ ২৩৪৫৬")).toEqual(["phone"]); expect(names("In 1998 the tram stopped at 5 every evening.")).toEqual([]);
  });
});
