import Link from "next/link";
import { LangButton, LangProvider } from "@/components/lang";
import { LanternIcon } from "@/components/icons";
import { getT } from "@/lib/lang";
export const dynamic = "force-dynamic";
export default async function PagesLayout({ children }: { children: React.ReactNode }) {
  const { lang, t } = await getT();
  return <LangProvider lang={lang}>
    <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-5 py-4 tall:px-8">
      <Link href="/" className="flex min-h-11 items-center gap-2 font-memory text-lg hover:text-lamp"><LanternIcon />{t("name")}</Link>
      <nav aria-label={t("menu")} className="flex flex-wrap items-center gap-x-5">{([["/memories", "list"], ["/threads", "threads"], ["/search", "search"], ["/leave", "leave"], ["/me", "mine"], ["/about", "about"]] as const).map(([h, k]) => <Link key={h} href={h} className="inline-flex min-h-9 items-center hover:text-lamp">{t(k)}</Link>)}<LangButton className="min-h-9 text-dim hover:text-lamp" /></nav>
    </header>
    <main id="content" tabIndex={-1} className="mx-auto max-w-6xl px-5 pb-28 pt-8 outline-none tall:px-8 tall:pt-14">{children}</main>
  </LangProvider>;
}
