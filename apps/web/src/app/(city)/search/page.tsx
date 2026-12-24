import type { Metadata } from "next";
import Form from "next/form";
import { headers } from "next/headers";
import Link from "next/link";
import { MemoryPanel } from "@/components/memory-panel";
import { Show } from "@/components/show";
import { getT } from "@/lib/lang";
import { digits } from "@/lib/i18n";
import { getDb } from "@/server/db";
import { callerHash, underLimit } from "@/server/http";
import { searchPublic } from "@/server/memories";
import { embedder } from "@/server/services";
export async function generateMetadata(): Promise<Metadata> { return { title: (await getT()).t("search") }; }
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { t, lang } = await getT(), raw = (await searchParams).q, q = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 100) ?? "", db = await getDb();
  const allowed = !q || (await underLimit(db, `search:${callerHash(new Request("http://x", { headers: await headers() }))}`, 60, 60)), found = q && allowed ? await searchPublic(db, q, embedder()) : [];
  return <MemoryPanel id="search"><Show ids={q ? found.map((m) => m.id) : null} threads={[]} />
    <h1 className="text-3xl tall:text-4xl">{t("searchT")}</h1><p className="mt-3 text-paper/90">{t("searchIntro")}</p>
    <Form action="/search" scroll={false} className="mt-6"><label htmlFor="q" className="mb-1 block">{t("searchHint")}</label><div className="flex gap-2"><input id="q" name="q" type="search" key={q} defaultValue={q} maxLength={100} className="field" /><button className="act act-main shrink-0">{t("searchGo")}</button></div></Form>
    <p role="status" className="quiet mt-6">{q && (allowed ? (found.length ? t("results", { n: found.length }) : t("noResults", { q })) : t("e_too_many"))}</p>
    <ul className="mt-2">{found.map((m) => <li key={m.id} className="border-b border-line py-3"><Link href={`/m/${m.id}`} scroll={false} lang={m.language} className="font-memory text-xl hover:text-lamp">{m.title}</Link><p className="quiet">{[m.place, m.year && digits(lang, m.year), m.sample && t("sample")].filter(Boolean).join(" · ")}</p></li>)}</ul>
  </MemoryPanel>;
}
