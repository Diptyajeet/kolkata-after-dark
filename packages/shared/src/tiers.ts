export type Tier = "high" | "medium" | "low" | "still";

export type TierSettings = {
  maxPixelRatio: number;
  rainDrops: number;
  mistLayers: number;
  reflection: "planar" | "sprites" | "baked";
  post: boolean;
  nearLanterns: number;
};

export const TIERS: Record<Exclude<Tier, "still">, TierSettings> = {
  high: { maxPixelRatio: 2, rainDrops: 5200, mistLayers: 6, reflection: "planar", post: true, nearLanterns: 420 },
  medium: { maxPixelRatio: 1.5, rainDrops: 2200, mistLayers: 4, reflection: "sprites", post: false, nearLanterns: 240 },
  low: { maxPixelRatio: 1, rainDrops: 600, mistLayers: 2, reflection: "baked", post: false, nearLanterns: 90 },
};

export const isTier = (v: unknown): v is Tier => v === "high" || v === "medium" || v === "low" || v === "still";

/** Median, so one long frame during loading does not decide the tier. */
export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/** Decide the next tier from recent frame times (ms). Steps one level at a time. */
export function adjustTier(tier: Tier, frameTimes: readonly number[], raisesLeft: number): Tier {
  if (tier === "still" || frameTimes.length < 40) return tier;
  const m = median(frameTimes);
  if (m > 22) return tier === "high" ? "medium" : "low";
  if (m < 10 && raisesLeft > 0) return tier === "low" ? "medium" : "high";
  return tier;
}

export type DeviceHints = { webgl: boolean; saveData: boolean; coarsePointer: boolean; cores: number; gpu: string };

/** First guess before any frame has been measured. Integrated graphics start at Medium. */
export function initialTier(h: DeviceHints): Tier {
  if (!h.webgl || h.saveData) return "still";
  if (/swiftshader|llvmpipe|software|basic render/i.test(h.gpu)) return "low";
  if (h.coarsePointer || h.cores <= 4) return "low";
  if (/nvidia|geforce|rtx|radeon rx|apple m\d/i.test(h.gpu)) return "high";
  return "medium";
}
