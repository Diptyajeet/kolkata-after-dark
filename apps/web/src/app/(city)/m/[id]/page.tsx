import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { MemoryBody } from "@/components/memory-card";
import { MemoryActions } from "@/components/memory-actions";
import { MemoryPanel } from "@/components/memory-panel";
import { Arrow } from "@/components/icons";
import { getT } from "@/lib/lang";
import { getDb } from "@/server/db";
import { env } from "@/server/env";
import { neighbours, publicMemory, publicThreads } from "@/server/memories";

type Props = { params: Promise<{ id: string }> };
const load = cache(async (id: string) => publicMemory(await getDb(), decodeURIComponent(id)));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = await load((await params).id);
  return m ? { title: m.title, description: [...m.body].slice(0, 150).join("") } : {};
}
export default async function MemoryPage({ params }: Props) {
  const m = await load((await params).id), { t, lang } = await getT();
  if (!m) notFound();
  const db = await getDb(), [near, threads] = await Promise.all([neighbours(db, m), publicThreads(db)]);
  return (
    <MemoryPanel id={m.id}>
      <h1 lang={m.language} className="mb-5 text-3xl tall:text-4xl">{m.title}</h1>
      <MemoryBody m={m} t={t} lang={lang} mediaBase={env.edgeUrl} />
      {threads.some((x) => x.memories.some((y) => y.id === m.id)) && <p className="mt-5 text-sm">{t("threadsWith")} {threads.filter((x) => x.memories.some((y) => y.id === m.id)).map((x) => <Link key={x.id} href={`/threads/${x.id}`} className="line ml-2 inline-block py-1 text-lamp">{lang === "bn" ? x.titleBn : x.titleEn}</Link>)}</p>}
      <MemoryActions id={m.id} title={m.title} />
      <nav aria-label={t("here")} className="mt-8 grid grid-cols-2 gap-4 border-t border-line pt-4">
        {near.previous && <Link href={`/m/${near.previous.id}`} scroll={false} className="group py-1"><span className="quiet flex items-center gap-1"><Arrow back />{t("previous")}</span><span className="font-memory group-hover:text-lamp">{near.previous.title}</span></Link>}
        {near.next && <Link href={`/m/${near.next.id}`} scroll={false} className="group col-start-2 py-1 text-right"><span className="quiet flex items-center justify-end gap-1">{t("next")}<Arrow /></span><span className="font-memory group-hover:text-lamp">{near.next.title}</span></Link>}
      </nav>
    </MemoryPanel>
  );
}
