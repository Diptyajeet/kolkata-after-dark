"use client";
import { useEffect, useRef, useState } from "react";
import { CHAPTERS } from "@/lib/chapters";
import { live } from "@/lib/store";
/** Designed pictures of each stop. Shown before the 3D view is ready, and in its place on the Still tier. */
export function StillCity({ active }: { active: boolean }) {
  const [i, setI] = useState(0), last = useRef(0);
  useEffect(() => {
    if (!active) return;
    const read = () => { const n = Math.round(live.current.progress * (CHAPTERS.length - 1)); if (n !== last.current) { last.current = n; setI(n); } };
    const timer = setInterval(read, 150); read(); return () => clearInterval(timer);
  }, [active]);
  return <div className="absolute inset-0" aria-hidden>{CHAPTERS.map((c, n) => (Math.abs(n - i) <= (active ? 1 : 0)) && (
    <picture key={c.id}><source media="(max-aspect-ratio: 1/1)" srcSet={`/stills/${c.still}-tall.webp`} />
      <img src={`/stills/${c.still}-wide.webp`} alt="" className="absolute inset-0 h-full w-full object-cover transition-opacity duration-1000" style={{ opacity: n === i ? 1 : 0 }} fetchPriority={n === 0 ? "high" : "low"} /></picture>))}</div>;
}
