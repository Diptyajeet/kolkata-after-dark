"use client";
import { useEffect } from "react";
import { DICT } from "@/lib/i18n";
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  const d = DICT[typeof document !== "undefined" && document.documentElement.lang === "bn" ? "bn" : "en"];
  return <main id="content" className="relative z-30 grid min-h-dvh place-content-center justify-items-start bg-night px-8"><h1 className="text-4xl tall:text-5xl">{d.errorT}</h1><p className="mt-3 max-w-[40ch] text-lg text-dim">{d.error}</p><button type="button" onClick={retry} className="act mt-7">{d.retry}</button></main>;
}
