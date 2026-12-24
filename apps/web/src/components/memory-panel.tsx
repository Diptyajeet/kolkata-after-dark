"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, ViewTransition } from "react";
import { CloseIcon } from "./icons";
import { useT } from "./lang";
/** The opened lantern. A side page on wide screens, a sheet from below on narrow ones. */
export function MemoryPanel({ id, children, wide = false }: { id: string; children: React.ReactNode; wide?: boolean }) {
  const { t } = useT(), router = useRouter(), ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true }); ref.current?.scrollTo({ top: 0 });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("[aria-expanded=true]")) router.push("/", { scroll: false }); };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  }, [id, router]);
  return <ViewTransition><main id="content" ref={ref} tabIndex={-1} className={`panel fixed inset-x-0 bottom-0 z-20 max-h-[62dvh] overflow-y-auto overscroll-contain px-5 pb-16 pt-4 outline-none tall:inset-y-0 tall:left-auto tall:right-0 tall:max-h-none tall:px-11 tall:pb-24 tall:pt-24 ${wide ? "tall:w-[38rem]" : "tall:w-[31rem]"} tall:max-w-[60vw]`}>
    <Link href="/" scroll={false} className="quiet mb-5 inline-flex min-h-11 items-center gap-2 hover:text-lamp"><CloseIcon />{t("back")}</Link>
    <article>{children}</article>
  </main></ViewTransition>;
}
