"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { ANCHORS, isTier, type Tier } from "@kad/shared";
const CityCanvas = dynamic(() => import("@kad/scene").then((m) => m.CityCanvas), { ssr: false });
const pick = ["string-3","string-6","string-11","string-14","string-21","string-28","string-35","steps-16","steps-10","steps-14","steps-23","steps-29","steps-40","tea-2","tea-7","chhatri-2","chhatri-5","chhatri-8","boats-1","boats-5","boats-8","boats-13","bridge-20","bridge-33","bridge-47","river-1","river-3","river-14","river-12","river-24","river-31","river-22"];
export default function Page() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => setQ(new URLSearchParams(location.search)), []);
  if (!q) return null;
  const t = q.get("tier") as Tier | null;
  return <div id="stage" style={{ position: "fixed", inset: 0 }}>
    <CityCanvas tier={isTier(t) && t !== "still" ? t : "medium"} progress={Number(q.get("p") ?? 0.3333)} hour={Number(q.get("hour") ?? 19.6)} freeze={q.has("freeze") ? Number(q.get("freeze")) : undefined} forceWebGL={q.has("gl2")}
      lanterns={ANCHORS.filter((a) => pick.includes(a.id)).map((a) => ({ id: a.id, anchorId: a.id, x: a.x, y: a.y, z: a.z, kind: "text" as const, sample: true }))}
      onReady={() => { document.body.dataset.ready = "1"; }} />
  </div>;
}
