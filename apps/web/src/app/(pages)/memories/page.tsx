import type { Metadata } from "next";
import Link from "next/link";
import { DISTRICTS, isDistrict } from "@kad/shared";
import { MemoryBody } from "@/components/memory-card";
import { getT } from "@/lib/lang";
import { getDb } from "@/server/db";
import { env } from "@/server/env";
import { publicList } from "@/server/memories";
export async function generateMetadata(): Promise<Metadata> { return { title: (await getT()).t("list") }; }
const SIZE = 18;
export default async function MemoriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams, { t, lang } = await getT();
  const district = isDistrict(q.district) ? q.district : undefined, language = q.language === "en" || q.language === "bn" ? q.language : undefined, page = Math.min(5000, Math.max(0, (Number(q.page) || 1) - 1));
  const { items, total } = await publicList(await getDb(), { page, size: SIZE, district, language }), pages = Math.max(1, Math.ceil(total / SIZE));
  const to = (o: Record<string, string | number | undefined>) => { const s = new URLSearchParams(); for (const [k, v] of Object.entries({ district, language, ...o })) if (v) s.set(k, String(v)); return `/memories${s.size ? `?${s}` : ""}`; };
  const tab = (on: boolean) => `inline-flex min-h-9 items-center border-b ${on ? "border-lamp text-paper" : "border-transparent text-dim hover:text-paper"}`;
  return <>
    <h1 className="max-w-[14ch] text-5xl tall:text-7xl">{t("listTitle")}</h1>
    <p className="mt-4 text-lg text-dim">{t("listIntro")} {t("count", { n: total })}.</p>
    <nav aria-label={t("place")} className="mt-9 flex flex-wrap gap-x-6"><Link href={to({ district: undefined })} aria-current={!district || undefined} className={tab(!district)}>{t("allDistricts")}</Link>{DISTRICTS.map((d) => <Link key={d} href={to({ district: d })} aria-current={district === d || undefined} className={tab(district === d)}>{t(`d_${d}`)}</Link>)}</nav>
    <nav aria-label={t("language")} className="mt-1 flex gap-x-6"><Link href={to({ language: undefined })} aria-current={!language || undefined} className={tab(!language)}>{t("allLanguages")}</Link><Link href={to({ language: "en" })} aria-current={language === "en" || undefined} className={tab(language === "en")}>English</Link><Link href={to({ language: "bn" })} lang="bn" aria-current={language === "bn" || undefined} className={tab(language === "bn")}>বাংলা</Link></nav>
    {items.length === 0 ? <div className="mt-20"><p className="font-memory text-2xl">{t("empty")}</p><Link href="/leave" className="act act-main mt-6">{t("emptyCta")}</Link></div> :
      <ol className="mt-12 columns-1 gap-14 md:columns-2 lg:columns-3">{items.map((m) => <li key={m.id} className="mb-14 break-inside-avoid"><article><h2 lang={m.language} className="mb-3 text-2xl"><Link href={`/m/${m.id}`} className="hover:text-lamp">{m.title}</Link></h2><MemoryBody m={m} t={t} lang={lang} mediaBase={env.edgeUrl} /></article></li>)}</ol>}
    {pages > 1 && <nav className="mt-6 flex items-center gap-6 border-t border-line pt-5">{page > 0 && <Link className="act" href={to({ page })}>{t("newer")}</Link>}<span className="quiet">{t("pageOf", { n: page + 1, m: pages })}</span>{page + 1 < pages && <Link className="act" href={to({ page: page + 2 })}>{t("older")}</Link>}</nav>}
  </>;
}
