import { ANCHOR_BY_ID } from "@kad/shared";
import { Journey } from "@/components/journey";
import { CHAPTERS } from "@/lib/chapters";
import { getLang } from "@/lib/lang";
import { getDb } from "@/server/db";
import { publicList } from "@/server/memories";
export default async function Home() {
  const [db, lang] = await Promise.all([getDb(), getLang()]);
  const { items } = await publicList(db, { page: 0, size: 200 });
  const used = new Set<string>();
  const near = Object.fromEntries(CHAPTERS.map((c) => {
    const here = items.filter((m) => c.spots.includes(ANCHOR_BY_ID.get(m.anchorId)?.spot ?? "") && !used.has(m.id)).sort((a, b) => Number(b.language === lang) - Number(a.language === lang)).slice(0, 3);
    here.forEach((m) => used.add(m.id));
    return [c.id, here.map((m) => ({ id: m.id, title: m.title, lang: m.language }))];
  }));
  return <Journey near={near} />;
}
