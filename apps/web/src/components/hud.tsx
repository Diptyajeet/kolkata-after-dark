"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Tier } from "@kad/shared";
import { digits } from "@/lib/i18n";
import { city, live, useCity, type RainMode, type TimeMode } from "@/lib/store";
import { ClockIcon, CloseIcon, LanternIcon, MenuIcon, PathIcon, RoamIcon, SearchIcon, SoundIcon } from "./icons";
import { LangButton, useT } from "./lang";

const round = "inline-flex h-11 min-w-11 items-center justify-center text-paper/90 hover:text-lamp transition-colors veil-text";
/** Controls sit at the edges. The menu holds links, and the clock holds everything about the night. */
export function Hud() {
  const { t } = useT(), path = usePathname(), [open, setOpen] = useState<"menu" | "night" | null>(null), box = useRef<HTMLDivElement>(null);
  const sound = useCity((s) => s.sound), roam = useCity((s) => s.camera.mode === "roam"), tier = useCity((s) => s.tier), visitors = useCity((s) => s.visitors);
  const [seen, setSeen] = useState(path); if (seen !== path) { setSeen(path); setOpen(null); }
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); box.current?.querySelector<HTMLElement>(`[data-for=${open}]`)?.focus(); } };
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(null); };
    addEventListener("keydown", key); addEventListener("pointerdown", out); return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", out); };
  }, [open]);
  const links = [["/memories", "list"], ["/threads", "threads"], ["/me", "mine"], ["/about", "about"]] as const;
  return (
    <div ref={box}>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between px-4 py-2 tall:px-7 tall:py-4 *:pointer-events-auto">
        <Link href="/" scroll={path === "/"} className="flex min-h-11 items-center gap-2 font-memory text-lg veil-text hover:text-lamp"><LanternIcon />{t("name")}</Link>
        <nav aria-label={t("menu")} className="flex items-center gap-1 tall:gap-3">
          <Link href="/search" className={round} aria-label={t("search")}><SearchIcon /></Link>
          <Link href="/leave" className="hidden min-h-11 items-center px-2 veil-text hover:text-lamp tall:inline-flex">{t("leave")}</Link>
          <button type="button" data-for="menu" className={round} aria-expanded={open === "menu"} aria-controls="menu" aria-label={t(open === "menu" ? "close" : "menu")} onClick={() => setOpen(open === "menu" ? null : "menu")}>{open === "menu" ? <CloseIcon /> : <MenuIcon />}</button>
        </nav>
      </header>
      {open === "menu" && <nav id="menu" aria-label={t("menu")} className="fixed right-0 top-0 z-30 flex h-dvh w-72 max-w-[85vw] flex-col gap-1 bg-gradient-to-l from-night via-night/95 to-night/80 px-7 pt-24">
        <Link href="/leave" className="py-2 font-memory text-2xl text-lamp">{t("leave")}</Link>
        {links.map(([href, k]) => <Link key={href} href={href} className="py-2 font-memory text-2xl hover:text-lamp">{t(k)}</Link>)}
        <LangButton className="mt-6 w-fit py-2 text-lg text-dim hover:text-lamp" />
      </nav>}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 pb-2 tall:px-6 tall:pb-4 *:pointer-events-auto" role="group" aria-label={t("controls")}>
        <div className="flex">
          <button type="button" className={round} aria-pressed={sound} aria-label={t(sound ? "soundOff" : "soundOn")} title={t(sound ? "soundOff" : "soundOn")} onClick={() => city.set({ sound: !sound })}><SoundIcon on={sound} /></button>
          {(path === "/" || path === "/leave") && tier && tier !== "still" && <button type="button" className={round} aria-pressed={roam} aria-label={t(roam ? "path" : "roam")} title={t(roam ? "path" : "roam")} onClick={() => city.camera({ type: roam ? "PATH" : "ROAM" })}>{roam ? <PathIcon /> : <RoamIcon />}</button>}
        </div>
        {roam && path === "/" && <p className="hidden pb-3 text-sm veil-text tall:block" role="status">{t("roamHelp")}</p>}
        <div className="flex items-center gap-2">
          {visitors > 1 && <span className="text-sm text-paper/80 veil-text" data-visitors={visitors}>{t("visitors", { n: visitors })}</span>}
          <button type="button" data-for="night" className={round} aria-expanded={open === "night"} aria-controls="night" aria-label={t("night")} title={t("night")} onClick={() => setOpen(open === "night" ? null : "night")}><ClockIcon /></button>
        </div>
        {open === "night" && <Night />}
      </div>
    </div>
  );
}

function Choice<V extends string>({ name, value, options, onChange }: { name: string; value: V; options: readonly (readonly [V, string])[]; onChange(v: V): void }) {
  return <fieldset className="mt-4"><legend className="quiet mb-1">{name}</legend><div className="flex flex-wrap gap-x-5 gap-y-1">{options.map(([v, text]) => (
    <label key={v} className="flex min-h-8 items-center border-b border-transparent text-paper/75 has-checked:border-lamp has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-lamp"><input type="radio" className="sr-only" name={name} checked={value === v} onChange={() => onChange(v)} />{text}</label>))}</div></fieldset>;
}
function Night() {
  const { t, lang } = useT(), time = useCity((s) => s.time), hour = useCity((s) => s.hour), rain = useCity((s) => s.rain), tier = useCity((s) => s.tier), [shown, setShown] = useState(live.current.hour);
  useEffect(() => { const id = setInterval(() => setShown(live.current.hour), 200); return () => clearInterval(id); }, []);
  const h = time === "manual" ? hour : shown, text = `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`;
  return <section id="night" aria-label={t("night")} className="absolute bottom-14 right-3 w-80 max-w-[calc(100vw-1.5rem)] bg-night/92 p-5 tall:right-6 tall:bottom-16">
    <p className="flex items-baseline justify-between"><label htmlFor="hour" className="quiet">{t("night")}</label><output className="font-memory text-2xl">{digits(lang, text)}</output></p>
    <input id="hour" className="time" type="range" min={0} max={23.9} step={0.1} value={h} aria-valuetext={text} onChange={(e) => city.set({ time: "manual", hour: Number(e.target.value) })} />
    <Choice<TimeMode> name={t("timeSource")} value={time} options={[["journey", t("timeJourney")], ["now", t("timeNow")], ["manual", t("timeManual")]]} onChange={(v) => city.set({ time: v, ...(v === "manual" ? { hour: live.current.hour } : {}) })} />
    <Choice<RainMode> name={t("weather")} value={rain} options={[["auto", t("rainAuto")], ["off", t("rainOff")], ["on", t("rainOn")]]} onChange={(v) => city.set({ rain: v })} />
    <Choice<Tier> name={t("quality")} value={tier ?? "medium"} options={[["high", t("q_high")], ["medium", t("q_medium")], ["low", t("q_low")], ["still", t("q_still")]]} onChange={(v) => { localStorage.setItem("kad:tier", v); city.set({ tier: v, tierByHand: true, lost: false, ready: v === tier }); if (v === "still") city.camera({ type: "PATH" }); }} />
  </section>;
}
