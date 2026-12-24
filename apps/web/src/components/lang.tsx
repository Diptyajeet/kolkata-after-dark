"use client";
import { createContext, use, useMemo } from "react";
import { translator, type Lang, type T } from "@/lib/i18n";
const Ctx = createContext<{ lang: Lang; t: T }>({ lang: "en", t: translator("en") });
export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) { return <Ctx value={useMemo(() => ({ lang, t: translator(lang) }), [lang])}>{children}</Ctx>; }
export const useT = () => use(Ctx);
export function LangButton({ className = "" }: { className?: string }) {
  const { lang, t } = useT(), other = lang === "en" ? "bn" : "en";
  return <button type="button" lang={other} className={className} onClick={() => { document.cookie = `lang=${other};path=/;max-age=31536000;samesite=lax`; location.reload(); }}>{t("otherLang")}</button>;
}
