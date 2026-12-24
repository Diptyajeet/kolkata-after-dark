import type { Key } from "./i18n";
/** One chapter for each camera stop, in the same order as STOPS in the scene package. `spots` are the lanterns nearby. */
export type Chapter = { id: string; still: string; title: Key; text: Key; spots: string[]; side: "left" | "right" };
export const CHAPTERS: readonly Chapter[] = [
  { id: "river", still: "river", title: "ch_river_t", text: "ch_river", spots: ["river"], side: "left" },
  { id: "rise", still: "rise", title: "ch_rise_t", text: "ch_rise", spots: ["bridge"], side: "right" },
  { id: "ghat", still: "ghat", title: "ch_ghat_t", text: "ch_ghat", spots: ["steps", "string"], side: "left" },
  { id: "tea", still: "tea", title: "ch_tea_t", text: "ch_tea", spots: ["tea"], side: "left" },
  { id: "pavilion", still: "pavilion", title: "ch_pavilion_t", text: "ch_pavilion", spots: ["chhatri"], side: "left" },
  { id: "boats", still: "boats", title: "ch_boats_t", text: "ch_boats", spots: ["boats"], side: "right" },
  { id: "under", still: "under", title: "ch_under_t", text: "ch_under", spots: ["bridge", "string"], side: "left" },
  { id: "college", still: "college", title: "ch_college_t", text: "ch_college", spots: ["stalls", "balconies"], side: "left" },
  { id: "tram", still: "tram", title: "ch_tram_t", text: "ch_tram", spots: ["tram", "wires"], side: "right" },
  { id: "lane", still: "lane", title: "ch_lane_t", text: "ch_lane", spots: ["workshops", "lane"], side: "right" },
  { id: "pandal", still: "pandal", title: "ch_pandal_t", text: "ch_pandal", spots: ["pandal", "courtyard"], side: "left" },
  { id: "dawn", still: "dawn", title: "ch_dawn_t", text: "ch_dawn", spots: [], side: "left" },
];
