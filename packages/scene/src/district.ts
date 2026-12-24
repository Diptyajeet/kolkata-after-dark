import type { DistrictId } from "@kad/shared";
import type { Baked, Lamp } from "./paper";

export type Part = { geometry: Baked; kind: "paper" | "wet"; mirror?: boolean };
export type District = {
  id: DistrictId;
  lamps: Lamp[];
  parts: Part[];
  water?: { x: number; z: number; w: number; d: number };
  /** x, y, z, width, height, strength */
  mist: [number, number, number, number, number, number][];
  boatTrack?: { x: number; z: number; w: number; d: number };
};
