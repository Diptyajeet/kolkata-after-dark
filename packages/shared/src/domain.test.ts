import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { adjustTier, applyEvent, cameraReducer, canMove, cluster, emptyCity, fuse, initialCamera, journeyHour, kolkataHour, median, PointTree, sampleDay, signBody, signToken, sniff, STATUSES, tokenize, verifyBody, verifyToken, visibleLanterns, type CameraEvent, type CityEvent } from "./index";

const lantern = (id: string, n: number) => ({ id, anchorId: `a${n}`, x: n, y: 1, z: 0, title: id, kind: "text" as const, sample: false });

describe("city events", () => {
  const events = fc.array(fc.record({ id: fc.constantFrom("a", "b", "c", "d"), lit: fc.boolean() }), { minLength: 1, maxLength: 25 })
    .map((xs) => xs.map((x, i): CityEvent => x.lit
      ? { type: "lit", seq: i + 1, district: "howrah", lantern: lantern(x.id, i) }
      : { type: "out", seq: i + 1, district: "howrah", id: x.id }));

  it("gives the same city for any order with repeats", () => {
    fc.assert(fc.property(events.chain((es) => fc.tuple(fc.constant(es), fc.shuffledSubarray(es, { minLength: es.length }), fc.array(fc.constantFrom(...es)))),
      ([es, shuffled, repeats]) => {
        const inOrder = es.reduce(applyEvent, emptyCity());
        const messy = [...repeats, ...shuffled, ...repeats].reduce(applyEvent, emptyCity());
        expect(visibleLanterns(messy)).toEqual(visibleLanterns(inOrder));
        expect(messy.seen.upTo).toBe(es.length);
        expect(messy.seen.ahead.size).toBe(0);
      }));
  });
  it("asks again from the first gap", () => {
    const e = (seq: number): CityEvent => ({ type: "lit", seq, district: "howrah", lantern: lantern(`m${seq}`, seq) });
    const s = [e(1), e(2), e(4)].reduce(applyEvent, emptyCity());
    expect(s.seen.upTo).toBe(2);
    expect(applyEvent(s, e(3)).seen.upTo).toBe(4);
  });
});

describe("camera", () => {
  const event = fc.oneof(
    fc.record({ type: fc.constant("VISIT" as const), id: fc.constantFrom("x", "y") }),
    fc.constantFrom<CameraEvent>({ type: "ARRIVED" }, { type: "LEAVE" }, { type: "ROAM" }, { type: "PATH" }, { type: "SCROLL" }));
  it("always gets back to the path after any interruption", () => {
    fc.assert(fc.property(fc.array(event), (es) => {
      const s = [...es, { type: "LEAVE" }, { type: "PATH" }, { type: "ARRIVED" }].reduce((a, e) => cameraReducer(a, e as CameraEvent), initialCamera);
      expect(s).toEqual({ mode: "path" });
    }));
  });
  it("returns to roaming when the visit began there", () => {
    const s = ([{ type: "ROAM" }, { type: "VISIT", id: "x" }, { type: "VISIT", id: "y" }, { type: "ARRIVED" }, { type: "LEAVE" }, { type: "ARRIVED" }] as CameraEvent[]).reduce(cameraReducer, initialCamera);
    expect(s).toEqual({ mode: "roam" });
  });
  it("does not leave a memory when its page scrolls", () => {
    const s = ([{ type: "VISIT", id: "x" }, { type: "ARRIVED" }, { type: "SCROLL" }] as CameraEvent[]).reduce(cameraReducer, initialCamera);
    expect(s.mode).toBe("visiting");
  });
});

describe("day cycle", () => {
  it("has no jumps, including at midnight", () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 24, noNaN: true }), (h) => {
      const a = sampleDay(h), b = sampleDay(h + 0.01);
      expect(Math.abs(a.lamps - b.lamps)).toBeLessThan(0.02);
      a.fog.forEach((v, i) => expect(Math.abs(v - b.fog[i]!)).toBeLessThan(0.02));
    }));
  });
  it("runs the journey from dusk to first light", () => {
    expect(journeyHour(0)).toBeCloseTo(18.4);
    expect(journeyHour(1)).toBeCloseTo(5.1);
  });
  it("uses Kolkata time", () => expect(kolkataHour(new Date("2026-01-01T20:00:00Z"))).toBeCloseTo(1.5));
});

describe("tiers", () => {
  it("ignores one long frame", () => expect(median([16, 16, 900, 16, 16])).toBe(16));
  it("steps down one level when slow and does not bounce without raises left", () => {
    expect(adjustTier("high", Array(60).fill(30), 1)).toBe("medium");
    expect(adjustTier("medium", Array(60).fill(6), 0)).toBe("medium");
  });
});

describe("picking and grouping", () => {
  const p3 = fc.record({ x: fc.double({ min: -100, max: 100, noNaN: true }), y: fc.double({ min: 0, max: 20, noNaN: true }), z: fc.double({ min: -100, max: -5, noNaN: true }) });
  it("finds a point the ray passes through", () => {
    fc.assert(fc.property(fc.array(p3, { minLength: 1, maxLength: 80 }), fc.nat(), (pts, n) => {
      const t = pts[n % pts.length]!;
      const len = Math.hypot(t.x, t.y, t.z);
      expect(new PointTree(pts).pick({ x: 0, y: 0, z: 0 }, { x: t.x / len, y: t.y / len, z: t.z / len }, 0.5, 0)).not.toBeNull();
    }));
  });
  it("tests only a small part of a large city", () => {
    const pts = Array.from({ length: 5000 }, (_, i) => ({ x: (i % 100) * 4 - 200, y: (i * 7) % 10, z: -Math.floor(i / 100) * 6 }));
    const tree = new PointTree(pts);
    tree.pick({ x: 0, y: 5, z: 20 }, { x: 0, y: 0, z: -1 }, 0.6, 0.012);
    expect(tree.tested).toBeLessThan(1000);
  });
  it("keeps every lantern when grouping", () => {
    fc.assert(fc.property(fc.array(p3), (pts) => { expect(cluster(pts, 8).reduce((n, c) => n + c.count, 0)).toBe(pts.length); }));
  });
});

describe("search helpers", () => {
  it("ranks an item found by both lists first", () => expect(fuse([["a", "b"], ["b", "c"]])[0]).toBe("b"));
  it("keeps Bengali words whole", () => expect(tokenize("প্রথম বৃষ্টি, Howrah!")).toEqual(["প্রথম", "বৃষ্টি", "howrah"].map((s) => s.normalize("NFC"))));
});

describe("tokens", () => {
  it("rejects changed, expired and misused tokens", async () => {
    const t = await signToken("s", "ws", { district: "howrah" }, 60, 0);
    expect(await verifyToken("s", "ws", t, 1000)).toMatchObject({ district: "howrah" });
    expect(await verifyToken("s", "ws", t, 61_000)).toBeNull();
    expect(await verifyToken("s", "upload", t, 1000)).toBeNull();
    expect(await verifyToken("other", "ws", t, 1000)).toBeNull();
    expect(await verifyToken("s", "ws", `x${t}`, 1000)).toBeNull();
  });
  it("ties a signature to its body", async () => {
    const sig = await signBody("s", "one");
    expect(await verifyBody("s", "one", sig)).toBe(true);
    expect(await verifyBody("s", "two", sig)).toBe(false);
  });
});

describe("memory rules", () => {
  it("never goes live without being checked", () => {
    for (const s of STATUSES) if (s !== "checking") expect(canMove(s, "live")).toBe(false);
  });
  it("reads the type from bytes", () => {
    expect(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0]))).toBe("image/jpeg");
    expect(sniff(new TextEncoder().encode("<svg onload=x>"))).toBeNull();
  });
});
