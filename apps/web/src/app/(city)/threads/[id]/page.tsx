import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ANCHOR_BY_ID, SPOT_BY_ID } from "@kad/shared";
import { Arrow } from "@/components/icons";
import { MemoryPanel } from "@/components/memory-panel";
import { Show } from "@/components/show";
import { getT } from "@/lib/lang";
import { getDb } from "@/server/db";
import { publicThreads } from "@/server/memories";
type Props = { params: Promise<{ id: string }> };
const load = cache(async (id: string) => (await publicThreads(await getDb())).find((x) => x.id === id));
export async function generateMetadata({ params }: Props): Promise<Metadata> { const x = await load((await params).id), { lang } = await getT(); return x ? { title: lang === "bn" ? x.titleBn : x.titleEn } : {}; }
export default async function ThreadPage({ params }: Props) {
  const { t, lang } = await getT(), x = await load((await params).id); if (!x) notFound();
  const ids = x.memories.map((m) => m.id);
  return <MemoryPanel id={x.id}><Show ids={ids} threads={[ids]} /><Link href="/threads" className="quiet inline-flex min-h-9 items-center gap-1 hover:text-lamp"><Arrow back />{t("threads")}</Link><h1 className="text-3xl tall:text-4xl">{lang === "bn" ? x.titleBn : x.titleEn}</h1><p className="quiet mt-2">{t("threadCount", { n: ids.length })}</p>
    <ol className="mt-6 border-l border-lamp/50 pl-5">{x.memories.map((m) => <li key={m.id} className="relative py-3 before:absolute before:-left-[1.53rem] before:top-6 before:h-2.5 before:w-2 before:rounded-[45%] before:bg-lamp"><Link href={`/m/${m.id}`} scroll={false} lang={m.language} className="font-memory text-xl hover:text-lamp">{m.title}</Link><p className="quiet">{SPOT_BY_ID.get(ANCHOR_BY_ID.get(m.anchorId)!.spot)![lang]}</p></li>)}</ol></MemoryPanel>;
}
