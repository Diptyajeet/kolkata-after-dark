import { z } from "zod";

/** A lantern is the public face of an approved memory: nothing private goes in here. */
export const lanternSchema = z.object({
  id: z.string().min(1).max(40),
  anchorId: z.string().min(1).max(40),
  x: z.number(), y: z.number(), z: z.number(),
  title: z.string().max(80),
  kind: z.enum(["text", "photo", "sound"]),
  sample: z.boolean(),
});
export type Lantern = z.infer<typeof lanternSchema>;

export const cityEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("lit"), seq: z.number().int().positive(), district: z.string(), lantern: lanternSchema }),
  z.object({ type: z.literal("out"), seq: z.number().int().positive(), district: z.string(), id: z.string() }),
]);
export type CityEvent = z.infer<typeof cityEventSchema>;

/**
 * City state is "the newest event seen for each memory". That makes applying events
 * commutative and idempotent, so order and repeats do not matter.
 */
export type CityState = { entries: ReadonlyMap<string, { seq: number; lantern: Lantern | null }>; seen: SeenRange };
/** Highest number below which nothing is missing, plus later numbers that arrived early. */
export type SeenRange = { upTo: number; ahead: ReadonlySet<number> };

export const emptyCity = (upTo = 0, lanterns: readonly Lantern[] = []): CityState => ({
  entries: new Map(lanterns.map((l) => [l.id, { seq: 0, lantern: l }])),
  seen: { upTo, ahead: new Set() },
});

export function applyEvent(state: CityState, e: CityEvent): CityState {
  if (e.seq <= state.seen.upTo || state.seen.ahead.has(e.seq)) return state;
  const id = e.type === "lit" ? e.lantern.id : e.id;
  const old = state.entries.get(id);
  let entries = state.entries;
  if (!old || e.seq > old.seq) {
    const next = new Map(entries);
    next.set(id, { seq: e.seq, lantern: e.type === "lit" ? e.lantern : null });
    entries = next;
  }
  const ahead = new Set(state.seen.ahead).add(e.seq);
  let upTo = state.seen.upTo;
  while (ahead.delete(upTo + 1)) upTo++;
  return { entries, seen: { upTo, ahead } };
}

export const visibleLanterns = (s: CityState): Lantern[] =>
  [...s.entries.values()].flatMap((e) => (e.lantern ? [e.lantern] : [])).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/* Messages on the socket */
export const clientMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("hello"), after: z.number().int().min(0) }),
  z.object({ type: z.literal("boat"), x: z.number().min(-1).max(1), z: z.number().min(-1).max(1) }),
]);
export type ClientMessage = z.infer<typeof clientMessageSchema>;
export type ServerMessage =
  | { type: "welcome"; you: string }
  | { type: "events"; events: CityEvent[]; latest: number }
  | { type: "reload" }
  | { type: "boats"; boats: [id: string, x: number, z: number][]; count: number };
