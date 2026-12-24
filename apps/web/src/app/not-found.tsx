import Link from "next/link";
import { getT } from "@/lib/lang";
export default async function NotFound() {
  const { t } = await getT();
  return <main id="content" className="relative z-30 grid min-h-dvh place-content-center justify-items-start bg-night px-8"><span aria-hidden className="mb-8 h-20 w-14 rounded-[46%] border border-line bg-deep" /><h1 className="text-4xl tall:text-5xl">{t("notFoundT")}</h1><p className="mt-3 max-w-[36ch] text-lg text-dim">{t("notFound")}</p><Link href="/" className="act mt-7">{t("back")}</Link></main>;
}
