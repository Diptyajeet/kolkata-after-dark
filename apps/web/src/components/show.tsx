"use client";
import { useEffect } from "react";
import { city } from "@/lib/store";
/** Tells the city which lanterns to brighten and which threads to draw, for as long as the page is open. */
export function Show({ ids, threads }: { ids: string[] | null; threads: string[][] }) {
  const key = JSON.stringify([ids, threads]);
  useEffect(() => { const [i, x] = JSON.parse(key) as [string[] | null, string[][]]; city.set({ emphasis: i && new Set(i), threads: x }); if (i?.length) city.camera({ type: "VISIT", id: "group" }); return () => { city.set({ emphasis: null, threads: [] }); city.camera({ type: "LEAVE" }); }; }, [key]);
  return null;
}
