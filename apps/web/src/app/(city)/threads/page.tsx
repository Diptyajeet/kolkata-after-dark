import type { Metadata } from "next";
import Link from "next/link";
import { MemoryPanel } from "@/components/memory-panel";
import { Show } from "@/components/show";
import { getT } from "@/lib/lang";
import { getDb } from "@/server/db";
import { publicThreads } from "@/server/memories";
export async function generateMetadata(): Promise<Metadata> { return { title: (await getT()).t("threads") }; }
export default async function ThreadsPage() {
  const { t, lang } = await getT(), all = await publicThreads(await getDb());
  return <MemoryPanel id="threads"><Show ids={null} threads={all.map((x) => x.memories.map((m) => m.id))} /><h1 className="text-3xl tall:text-4xl">{t("threadsT")}</h1><p className="mt-3 text-paper/90">{t("threadsIntro")}</p>
    {all.length ? <ul className="mt-7">{all.map((x) => <li key={x.id} className="border-b border-line py-4"><Link href={`/threads/${x.id}`} className="font-memory text-2xl hover:text-lamp">{lang === "bn" ? x.titleBn : x.titleEn}</Link><p className="quiet">{t("threadCount", { n: x.memories.length })}</p></li>)}</ul> : <p className="mt-8">{t("empty")}</p>}</MemoryPanel>;
}
