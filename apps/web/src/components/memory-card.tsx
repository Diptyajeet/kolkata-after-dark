import type { PublicMemory } from "@/server/memories";
import { digits, type Key, type Lang, type T } from "@/lib/i18n";
import { Player } from "./player";
/** Photo, sound, words, place and date. Used by the memory view and the list. */
export function MemoryBody({ m, t, lang, mediaBase }: { m: PublicMemory; t: T; lang: Lang; mediaBase: string }) {
  return <>
    {m.mediaKind === "photo" && m.mediaId && (
      // eslint-disable-next-line @next/next/no-img-element -- already resized, and served from the file origin
      <img src={`${mediaBase}/media/${m.mediaId}/large.webp`} srcSet={`${mediaBase}/media/${m.mediaId}/small.webp 480w, ${mediaBase}/media/${m.mediaId}/large.webp ${m.width}w`} sizes="(min-width: 40rem) 30rem, 92vw" width={m.width ?? 1200} height={m.height ?? 900} alt={t("photoAlt", { title: m.title })} className="mb-6 h-auto w-full" loading="lazy" />)}
    <p lang={m.language} className="memory-text">{m.body}</p>
    {m.mediaKind === "sound" && m.mediaId && <Player src={`${mediaBase}/media/${m.mediaId}/sound`} peaks={m.peaks ?? []} seconds={m.seconds ?? 0} label={t("soundAlt", { title: m.title })} play={t("playSound")} pause={t("pauseSound")} />}
    <p className="mt-5 font-memory italic text-paper/85">{m.displayName ? t("by", { name: m.displayName }) : t("anonymous")}</p>
    <p className="quiet mt-1">{[m.place, m.year && digits(lang, m.year), m.feeling && t(`f_${m.feeling}` as Key)].filter(Boolean).join(" · ")}</p>
    {m.sample && <p className="mt-4 border-l-2 border-lamp pl-3 text-sm text-dim"><strong className="font-semibold text-lamp">{t("sample")}.</strong> {t("sampleNote")}</p>}
  </>;
}
