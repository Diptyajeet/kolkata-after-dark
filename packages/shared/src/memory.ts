import { z } from "zod";
export const DISTRICTS = ["howrah", "college-street", "kumartuli"] as const;
export type DistrictId = (typeof DISTRICTS)[number];
export const isDistrict = (v: unknown): v is DistrictId => DISTRICTS.includes(v as DistrictId);
export const FEELINGS = ["tender", "joyful", "homesick", "proud", "grieving", "curious"] as const;
export const TEXT_LIMIT = 600;
export const SOUND_LIMIT_SECONDS = 60;
export const PHOTO_LIMIT_BYTES = 6 * 1024 * 1024;
export const SOUND_LIMIT_BYTES = 3 * 1024 * 1024;

const count = (s: string) => [...s].length;
export const memoryInput = z.object({
  title: z.string().trim().min(1).max(80),
  text: z.string().trim().min(1).refine((s) => count(s) <= TEXT_LIMIT, "too long"),
  place: z.string().trim().min(1).max(80),
  year: z.number().int().min(1900).max(2100).nullable(),
  feeling: z.enum(FEELINGS).nullable(),
  language: z.enum(["en", "bn"]),
  anchorId: z.string().min(1).max(40),
  displayName: z.string().trim().max(60).nullable(),
  ownsContent: z.literal(true),
  peopleAgreed: z.literal(true),
  mediaId: z.uuid().nullable(),
});
export type MemoryInput = z.infer<typeof memoryInput>;

export const STATUSES = ["received", "checking", "live", "needs_change", "hidden", "rejected"] as const;
export type Status = (typeof STATUSES)[number];
/** The only status that may ever appear in a public response. */
export const PUBLIC_STATUS: Status = "live";

const MOVES: Record<Status, readonly Status[]> = {
  received: ["checking"],
  checking: ["live", "needs_change", "rejected"],
  needs_change: ["received"],
  live: ["hidden", "received", "needs_change", "rejected"],
  hidden: ["received"],
  rejected: [],
};
export const canMove = (from: Status, to: Status) => MOVES[from].includes(to);

export const uploadRequest = z.object({
  kind: z.enum(["photo", "sound"]),
  bytes: z.number().int().positive(),
  type: z.enum(["image/jpeg", "image/webp", "image/png", "audio/webm", "audio/mp4", "audio/ogg"]),
}).refine((v) => v.type.startsWith(v.kind === "photo" ? "image/" : "audio/"))
  .refine((v) => v.bytes <= (v.kind === "photo" ? PHOTO_LIMIT_BYTES : SOUND_LIMIT_BYTES));

/** Work out a file's type from its bytes. The name and the declared type are never trusted. */
export function sniff(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | "audio/webm" | "audio/mp4" | "audio/ogg" | null {
  const s = (o: number, t: string) => [...t].every((c, i) => b[o + i] === c.charCodeAt(0));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && s(1, "PNG")) return "image/png";
  if (s(0, "RIFF") && s(8, "WEBP")) return "image/webp";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "audio/webm";
  if (s(4, "ftyp")) return "audio/mp4";
  if (s(0, "OggS")) return "audio/ogg";
  return null;
}
