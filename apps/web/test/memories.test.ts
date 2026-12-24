import * as fc from "fast-check";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import path from "node:path";
import { ANCHORS, applyEvent, emptyCity, visibleLanterns, type CityEvent, type MemoryInput } from "@kad/shared";
import { connect, migrate, type Connection } from "@/server/db/connect";
import { memory, outbox, user } from "@/server/db/schema";
import { cityOf, createMemory, decide, deleteMemory, editMemory, flushOutbox, hideMemory, lanternsNear, neighbours, ownMemory, publicList, publicMemory, publicThreads, readyForReview, Refused, searchPublic, unhideMemory } from "@/server/memories";
import { addSamples, removeSamples } from "@/server/samples";

const folder = path.resolve(import.meta.dirname, "../src/server/db/migrations");
const url = process.env.TEST_DATABASE_URL ?? null;
let c: Connection;
const input = (anchorId: string, o: Partial<MemoryInput> = {}): MemoryInput => ({ title: "A walk", text: "zebrafish lantern", place: "Ghat", year: 2001, feeling: null, language: "en", anchorId, displayName: null, ownsContent: true, peopleAgreed: true, mediaId: null, ...o });
const howrah = ANCHORS.filter((a) => a.district === "howrah").map((a) => a.id);

beforeAll(async () => { c = await connect({ url }); await migrate(c.db, folder); await migrate(c.db, folder); }, 60_000);
afterAll(() => c.close());
beforeEach(async () => {
  await c.db.execute(sql`TRUNCATE "user", memory, media, thread, thread_memory, report, moderation_event, outbox, pipeline_step CASCADE`);
  await c.db.execute(sql`UPDATE district SET seq = 0`);
  await c.db.insert(user).values([{ id: "u1", name: "One", email: "one@test" }, { id: "u2", name: "Two", email: "two@test" }]);
});
const allPublic = async () => JSON.stringify([
  await cityOf(c.db, "howrah"), await publicList(c.db, { page: 0, size: 100 }), await searchPublic(c.db, "zebrafish", null), await publicThreads(c.db), await lanternsNear(c.db, 40, -40, 400),
]);

describe("what the public can see", () => {
  it("never includes a memory that is not approved, whatever happened to it", async () => {
    const action = fc.constantFrom("check", "approve", "change", "reject", "hide", "unhide", "edit", "delete");
    await fc.assert(fc.asyncProperty(fc.array(action, { maxLength: 9 }), async (actions) => {
      await c.db.execute(sql`DELETE FROM memory`);
      const id = await createMemory(c.db, "u1", input(howrah[0]!));
      for (const a of actions) {
        const run = { check: () => readyForReview(c.db, id), approve: () => decide(c.db, "admin", id, { action: "approve" }), change: () => decide(c.db, "admin", id, { action: "request_change", reason: "x" }), reject: () => decide(c.db, "admin", id, { action: "reject", reason: "x" }), hide: () => hideMemory(c.db, "u1", id), unhide: () => unhideMemory(c.db, "u1", id), edit: () => editMemory(c.db, "u1", id, input(howrah[1]!)), delete: () => deleteMemory(c.db, "u1", id) }[a];
        await run().catch((e) => { if (!(e instanceof Refused)) throw e; });
        const live = (await ownMemory(c.db, "u1", id))?.status === "live";
        expect((await allPublic()).includes(id)).toBe(live);
        expect((await publicMemory(c.db, id)) !== null).toBe(live);
      }
    }), { numRuns: 25 });
  }, 60_000);

  it("matches what the event stream says", async () => {
    const id = await createMemory(c.db, "u1", input(howrah[0]!));
    await readyForReview(c.db, id); await decide(c.db, "admin", id, { action: "approve" }); await hideMemory(c.db, "u1", id);
    await unhideMemory(c.db, "u1", id); await readyForReview(c.db, id); await decide(c.db, "admin", id, { action: "approve" });
    const events = (await c.db.select().from(outbox)).map((r) => r.payload);
    const city = [...events].reverse().reduce(applyEvent, emptyCity());
    expect(visibleLanterns(city)).toEqual((await cityOf(c.db, "howrah")).lanterns);
    expect(city.seen.upTo).toBe((await cityOf(c.db, "howrah")).seq);
  });
});

describe("anchors", () => {
  it("never holds two lanterns, even when asked at the same time", async () => {
    const results = await Promise.allSettled(Array.from({ length: 12 }, (_, i) => createMemory(c.db, i % 2 ? "u1" : "u2", input(howrah[3]!))));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of results) if (r.status === "rejected") expect(r.reason).toMatchObject({ code: "taken" });
  });
  it("gives numbers without gaps when approvals happen together", async () => {
    const ids = await Promise.all(howrah.slice(0, 10).map((a) => createMemory(c.db, "u1", input(a))));
    await Promise.all(ids.map((id) => readyForReview(c.db, id)));
    await Promise.all(ids.map((id) => decide(c.db, "admin", id, { action: "approve" })));
    expect((await c.db.select({ seq: outbox.seq }).from(outbox)).map((r) => r.seq).sort((a, b) => a - b)).toEqual(ids.map((_, i) => i + 1));
  });
});

describe("ownership", () => {
  it("answers 'not found' to other people", async () => {
    const id = await createMemory(c.db, "u1", input(howrah[0]!));
    for (const run of [() => hideMemory(c.db, "u2", id), () => deleteMemory(c.db, "u2", id), () => editMemory(c.db, "u2", id, input(howrah[1]!))]) await expect(run()).rejects.toMatchObject({ code: "not_found" });
    expect(await ownMemory(c.db, "u2", id)).toBeNull();
  });
});

describe("outbox", () => {
  it("keeps events that could not be sent and sends them later", async () => {
    const id = await createMemory(c.db, "u1", input(howrah[0]!)); await readyForReview(c.db, id); await decide(c.db, "admin", id, { action: "approve" });
    expect(await flushOutbox(c.db, async () => { throw new Error("down"); })).toEqual({ sent: 0, failed: 1 });
    expect(await flushOutbox(c.db, async () => {})).toEqual({ sent: 0, failed: 0 });
    await c.db.execute(sql`UPDATE outbox SET next_at = now()`);
    const got: CityEvent[] = [];
    expect(await flushOutbox(c.db, async (e) => { got.push(...e); })).toEqual({ sent: 1, failed: 0 });
    expect(got[0]).toMatchObject({ type: "lit", seq: 1 });
  });
});

describe("samples and search", () => {
  it("adds 40 labelled samples once, finds them in both languages, and removes them", async () => {
    expect(await addSamples(c.db)).toBe(40);
    expect(await addSamples(c.db)).toBe(0);
    expect((await searchPublic(c.db, "ferry", null)).map((m) => m.title)).toContain("The last ferry");
    expect((await searchPublic(c.db, "umbrela", null)).map((m) => m.title)).toContain("The umbrella man");
    expect((await searchPublic(c.db, "বৃষ্টি", null)).map((m) => m.title)).toContain("বৃষ্টির ভেতর বাবার সাইকেল");
    expect((await searchPublic(c.db, "1994", null))[0]?.title).toBe("The last ferry");
    expect(await searchPublic(c.db, "'); drop table memory; --", null)).toBeInstanceOf(Array);
    const m = (await publicMemory(c.db, "sample-string-6"))!;
    const near = await neighbours(c.db, m);
    expect(near.next && (await neighbours(c.db, (await publicMemory(c.db, near.next.id))!)).previous?.id).toBe(m.id);
    expect((await publicThreads(c.db)).length).toBe(5);
    expect(await removeSamples(c.db)).toBe(40);
    expect(await c.db.select().from(memory)).toHaveLength(0);
    expect(await publicThreads(c.db)).toHaveLength(0);
  });
});

describe("search by thread", () => {
  it("finds memories by the name of their thread, in both languages", async () => {
    await c.db.execute(sql`DELETE FROM moderation_event`); await addSamples(c.db);
    const puja = (await publicThreads(c.db)).find((t) => t.id === "durga-puja")!.memories.map((m) => m.id).sort();
    for (const q of ["puja", "পুজো", "দুর্গা"]) { const found = (await searchPublic(c.db, q, null)).map((m) => m.id); if (q === "puja") expect(found).toEqual(expect.arrayContaining(puja)); else expect(found.length, q).toBeGreaterThan(0); }
  });
});
