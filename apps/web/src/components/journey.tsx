"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CHAPTERS } from "@/lib/chapters";
import { city, live, useCity, walk } from "@/lib/store";
import { LanternIcon } from "./icons";
import { useT } from "./lang";

type Near = Record<string, { id: string; title: string; lang: string }[]>;
/** The walk. Each chapter is an ordinary section of text, and its place on the page is a place on the camera path. */
export function Journey({ near }: { near: Near }) {
  const { t } = useT(), root = useRef<HTMLElement>(null), veil = useRef<HTMLDivElement>(null), roam = useCity((s) => s.camera.mode === "roam"), ready = useCity((s) => s.ready), tier = useCity((s) => s.tier);
  useLayoutEffect(() => { if (walk.scrollY > 0) scrollTo({ top: walk.scrollY, behavior: "instant" }); }, []);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const stops = gsap.utils.toArray<HTMLElement>("[data-stop]");
      // Progress is piecewise, so a chapter's text is centred exactly when the camera reaches its stop.
      const centres = () => stops.map((el) => { const b = el.getBoundingClientRect(); return b.top + scrollY + b.height / 2 - innerHeight / 2; });
      let at = centres();
      const read = () => {
        const y = scrollY; let i = 0; while (i < at.length - 2 && y >= at[i + 1]!) i++;
        const f = Math.min(1, Math.max(0, (y - at[i]!) / Math.max(1, at[i + 1]! - at[i]!)));
        live.current.progress = (i + f) / (at.length - 1);
        if (veil.current) { const o = 1 - Math.min(1, Math.max(0, (y - innerHeight * 0.18) / (innerHeight * 0.62))); veil.current.style.opacity = String(o); veil.current.style.visibility = o === 0 ? "hidden" : "visible"; }
        if (!location.pathname.startsWith("/m/")) walk.scrollY = y;
      };
      ScrollTrigger.create({ trigger: root.current, start: 0, end: "max", onUpdate: () => { read(); city.camera({ type: "SCROLL" }); }, onRefresh: () => { at = centres(); read(); } });
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) stops.forEach((el, i) => {
        // The words arrive with the view, and are gone before they reach the header.
        const text = el.querySelector("[data-text]"), line = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: el, start: "top 78%", end: "bottom 45%", scrub: true } });
        line.fromTo(text, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.21 }, 0); if (i < stops.length - 1) line.to(text, { autoAlpha: 0, duration: 0.1 }, 0.64); line.set({}, {}, 1);
      });
      read();
    }, root);
    return () => ctx.revert();
  }, []);
  return (
    <main id="content" ref={root} className="pointer-events-none relative z-10 overflow-x-clip" inert={roam}>
      <div ref={veil} aria-hidden className="fixed inset-0 -z-10 bg-night" />
      <section className="flex min-h-dvh flex-col items-center justify-center px-6 pb-24 text-center">
        <span aria-hidden className="mb-9 block h-24 w-16 rounded-[46%] bg-[radial-gradient(ellipse_at_50%_62%,#fff1cf_0%,#ffbd6b_30%,#e07a2c_72%,#7a3a14_100%)] shadow-[0_0_90px_28px_#ff9a3c4d] motion-safe:animate-[pulse_5s_ease-in-out_infinite]" />
        <h1 className="max-w-[17ch] text-4xl tall:text-6xl">{t("name")}</h1>
        <p className="mt-5 max-w-[34ch] font-memory text-xl text-paper/90">{t("invite")}</p>
        <p className="mt-3 text-dim">{t("invite2")}</p>
        <a href="#ghat" className="act pointer-events-auto mt-8">{t("skip")}</a>
        <p role="status" className="mt-4 h-6 text-sm text-dim">{tier !== null && !ready && tier !== "still" ? t("loadingCity") : ""}</p>
      </section>
      {CHAPTERS.map((c) => (
        <section key={c.id} id={c.id} data-stop className={`flex min-h-[135dvh] items-center px-5 tall:px-[7vw] ${c.side === "right" ? "tall:justify-end" : ""}`} style={{ visibility: roam ? "hidden" : undefined }}>
          <div data-text className="scrim mt-[36dvh] max-w-[23rem] veil-text tall:mt-0">
            <h2 className="text-3xl tall:text-[2.6rem]">{t(c.title)}</h2>
            <p className="mt-3 text-lg leading-relaxed text-paper/95">{t(c.text)}</p>
            {!!near[c.id]?.length && <><h3 className="mt-6 flex items-center gap-2 font-quiet text-sm text-lamp"><LanternIcon size={16} />{t("here")}</h3>
              <ul className="mt-1">{near[c.id]!.map((m) => <li key={m.id}><Link href={`/m/${m.id}`} scroll={false} lang={m.lang} className="line pointer-events-auto inline-block py-1.5 font-memory text-lg">{m.title}</Link></li>)}</ul></>}
            {c.id === CHAPTERS.at(-1)!.id && <Link href="/leave" className="act act-main pointer-events-auto mt-7">{t("leave")}</Link>}
          </div>
        </section>))}
    </main>
  );
}
