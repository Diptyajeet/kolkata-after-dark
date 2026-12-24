import type { Metadata, Viewport } from "next";
import "@fontsource/tiro-bangla/400.css";
import "@fontsource/tiro-bangla/400-italic.css";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/600.css";
import "./globals.css";
import { DICT } from "@/lib/i18n";
import { getT } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getT(), d = DICT[lang];
  return { metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"), title: { default: d.name, template: `%s · ${d.name}` }, description: d.invite };
}
export const viewport: Viewport = { themeColor: "#04110f", colorScheme: "dark" };
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, t } = await getT();
  return <html lang={lang}><body><a href="#content" className="act fixed left-3 top-3 z-50 -translate-y-24 focus:translate-y-0">{t("skipContent")}</a>{children}</body></html>;
}
