import type { Metadata } from "next";
import { getT } from "@/lib/lang";
export async function generateMetadata(): Promise<Metadata> { return { title: (await getT()).t("about") }; }
export default async function AboutPage() {
  const { t } = await getT();
  return <div className="max-w-[38rem]"><h1 className="text-5xl tall:text-7xl">{t("aboutT")}</h1>
    <div className="memory-text mt-9 space-y-5"><p>{t("about1")}</p><p>{t("about2")}</p><p>{t("about3")}</p></div>
    <h2 className="mt-14 text-3xl">{t("aboutHow")}</h2><p className="mt-3 text-lg text-paper/90">{t("aboutHow1")}</p>
    <h2 className="mt-12 text-3xl">{t("aboutPrivacy")}</h2><p className="mt-3 text-lg text-paper/90">{t("aboutPrivacy1")}</p></div>;
}
