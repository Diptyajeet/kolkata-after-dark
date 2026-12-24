export const STEPS = ["verify", "sizes", "waveform", "checks", "search", "queue"] as const;
export type Step = (typeof STEPS)[number];
export const MAX_ATTEMPTS = 5;
/** 2 s, 8 s, 32 s, 128 s */
export const retryDelayMs = (attempt: number) => 2000 * 4 ** Math.max(0, attempt - 1);
