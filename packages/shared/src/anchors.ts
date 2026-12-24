import type { DistrictId } from "./memory";
import { CELL } from "./grid";

/** Places where a lantern may hang. Generated the same way on the server and in the scene. */
export type Anchor = { id: string; district: DistrictId; spot: string; x: number; y: number; z: number };
export type Spot = { id: string; district: DistrictId; en: string; bn: string };

export const SPOTS: readonly Spot[] = [
  { id: "steps", district: "howrah", en: "The ghat steps", bn: "ঘাটের সিঁড়ি" },
  { id: "tea", district: "howrah", en: "The tea stall", bn: "চায়ের দোকান" },
  { id: "string", district: "howrah", en: "The riverside string of lights", bn: "নদীর ধারের আলোর মালা" },
  { id: "chhatri", district: "howrah", en: "The river pavilion", bn: "নদীর ধারের ছত্রী" },
  { id: "boats", district: "howrah", en: "The country boats", bn: "দেশি নৌকা" },
  { id: "bridge", district: "howrah", en: "The bridge railing", bn: "সেতুর রেলিং" },
  { id: "river", district: "howrah", en: "Afloat on the river", bn: "নদীর জলে ভাসমান" },
  { id: "stalls", district: "college-street", en: "The bookstalls", bn: "বইয়ের দোকান" },
  { id: "wires", district: "college-street", en: "The tram wires", bn: "ট্রামের তার" },
  { id: "balconies", district: "college-street", en: "The balconies", bn: "বারান্দা" },
  { id: "tram", district: "college-street", en: "The waiting tram", bn: "দাঁড়িয়ে থাকা ট্রাম" },
  { id: "workshops", district: "kumartuli", en: "The clay workshops", bn: "মাটির কারখানা" },
  { id: "pandal", district: "kumartuli", en: "The pandal arch", bn: "প্যান্ডেলের তোরণ" },
  { id: "courtyard", district: "kumartuli", en: "The alpona courtyard", bn: "আলপনার উঠোন" },
  { id: "lane", district: "kumartuli", en: "The festival lane", bn: "উৎসবের গলি" },
];

/** World position of each district. Water level is y = 0 and ground on the bank is y = GROUND. */
export const GROUND = 5.2;
export const DISTRICT_ORIGIN: Record<DistrictId, { x: number; z: number }> = {
  howrah: { x: 0, z: 0 },
  "college-street": { x: 300, z: 40 },
  kumartuli: { x: 300, z: -230 },
};

const jitter = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) - 0.5; };

function make(): Anchor[] {
  const out: Anchor[] = [];
  const add = (district: DistrictId, spot: string, n: number, at: (i: number) => [number, number, number]) => {
    const o = DISTRICT_ORIGIN[district];
    for (let i = 0; i < n; i++) {
      const [x, y, z] = at(i);
      out.push({ id: `${spot}-${i + 1}`, district, spot, x: +(x + o.x).toFixed(2), y: +y.toFixed(2), z: +(z + o.z).toFixed(2) });
    }
  };
  // Howrah: the ghat falls from x = 54 (y = 5.2) to the water at x = 40.
  add("howrah", "string", 48, (i) => { const u = (i % 8) / 8 + 0.06; const bay = Math.floor(i / 8); return [55.4, 9.3 - Math.sin(u * Math.PI) * 1.25, 14 - (bay + u) * 14]; });
  add("howrah", "steps", 60, (i) => { const s = i % 6; return [41.6 + s * 2.1, 0.95 + s * 0.8, 6 - Math.floor(i / 6) * 8.4 + jitter(i) * 5]; });
  add("howrah", "tea", 12, (i) => [59 + (i % 2) * 1.4, 7.72, -13 - Math.floor(i / 2) * 1.15 - (i % 2) * 0.5]);
  add("howrah", "chhatri", 12, (i) => { const a = (i / 12) * Math.PI * 2; return [48 + Math.cos(a) * 3.3, 7.7, -45 + Math.sin(a) * 3.3]; });
  add("howrah", "boats", 18, (i) => { const b = Math.floor(i / 3); return [34 - (b % 3) * 7.5, 2.1 + (i % 3) * 0.35, -8 - b * 13 + (i % 3) * 1.6]; });
  add("howrah", "bridge", 64, (i) => [-86 + i * 1.95, 13.4, -143.2]);
  add("howrah", "river", 140, (i) => { const r = Math.floor(i / 10); return [30 - (i % 10) * 10.5 + jitter(i) * 7, 0.55, -12 - r * 8.6 + jitter(i + 500) * 6]; });
  // College Street: the road runs along x, 14 wide, with stalls on both sides.
  add("college-street", "stalls", 80, (i) => { const side = i % 2 ? 1 : -1; return [-56 + Math.floor(i / 2) * 2.85, GROUND + 2.75, side * 7.6]; });
  add("college-street", "wires", 60, (i) => { const row = i % 3 - 1; return [-54 + Math.floor(i / 3) * 5.6 + row * 1.3, GROUND + 7 + jitter(i) * 0.8, row * 3.4]; });
  add("college-street", "balconies", 56, (i) => { const side = i % 2 ? 1 : -1; return [-55 + Math.floor(i / 4) * 8.4, GROUND + (Math.floor(i / 2) % 2 ? 9.6 : 6.1), side * 10.4]; });
  add("college-street", "tram", 12, (i) => [8 + i * 1.15, GROUND + 3.95, 1.05]);
  // Kumartuli: a lane along z that opens into a court with the pandal.
  add("kumartuli", "workshops", 60, (i) => { const side = i % 2 ? 1 : -1; return [side * 4.3, GROUND + 3.1, 52 - Math.floor(i / 2) * 1.75]; });
  add("kumartuli", "lane", 60, (i) => { const u = (i % 5) / 4; return [-3.6 + u * 7.2, GROUND + 6.3 - Math.sin(u * Math.PI) * 1.1, 50 - Math.floor(i / 5) * 4.4]; });
  add("kumartuli", "pandal", 40, (i) => { const a = (i / 39) * Math.PI; return [Math.cos(a) * 11.5, GROUND + 4 + Math.sin(a) * 11, -37.4]; });
  add("kumartuli", "courtyard", 48, (i) => { const a = (i / 48) * Math.PI * 2, r = 9.5 + (i % 3) * 1.6; return [Math.cos(a) * r, GROUND + 0.55, -19 + Math.sin(a) * r * 0.8]; });
  return out;
}

export const ANCHORS: readonly Anchor[] = make();
export const ANCHOR_BY_ID: ReadonlyMap<string, Anchor> = new Map(ANCHORS.map((a) => [a.id, a]));
export const SPOT_BY_ID: ReadonlyMap<string, Spot> = new Map(SPOTS.map((s) => [s.id, s]));
export const anchorCell = (a: Anchor) => [Math.floor(a.x / CELL), Math.floor(a.z / CELL)] as const;
