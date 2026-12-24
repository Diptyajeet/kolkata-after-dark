import { DISTRICTS } from "@kad/shared";
import { CityShell } from "@/components/city-shell";
import { LangProvider } from "@/components/lang";
import { getLang } from "@/lib/lang";
import { getDb } from "@/server/db";
import { cityOf } from "@/server/memories";
export const dynamic = "force-dynamic";
export default async function CityLayout({ children }: { children: React.ReactNode }) {
  const [db, lang] = await Promise.all([getDb(), getLang()]);
  const initial = await Promise.all(DISTRICTS.map(async (id) => ({ id, ...(await cityOf(db, id)) })));
  return <LangProvider lang={lang}><CityShell initial={initial}>{children}</CityShell></LangProvider>;
}
