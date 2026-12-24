"use client";
import { useState } from "react";
import type { Key } from "@/lib/i18n";
import { useT } from "./lang";
export function SignIn({ next, failed, email, providers }: { next: string; failed: boolean; email: boolean; providers: { google: boolean; github: boolean } }) {
  const { t } = useT(), [note, setNote] = useState<Key | null>(null), [error, setError] = useState<Key | null>(failed ? "badLink" : null), [busy, setBusy] = useState(false);
  const call = async (path: string, data: object) => { setBusy(true); setError(null); try { const r = await fetch(`/api/auth/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }); if (!r.ok) { setError(r.status === 429 ? "e_too_many" : "e_other"); return null; } return (await r.json()) as { url?: string }; } catch { setError("e_offline"); return null; } finally { setBusy(false); } };
  const social = async (provider: string) => { const r = await call("sign-in/social", { provider, callbackURL: next, errorCallbackURL: "/sign-in" }); if (r?.url) location.href = r.url; };
  return <><div aria-hidden className="fixed inset-y-0 right-0 -z-10 hidden w-1/2 bg-[url(/stills/tea-wide.webp)] bg-cover bg-[60%_50%] [mask-image:linear-gradient(to_right,transparent,#000_45%)] lg:block" /><div className="relative max-w-md"><h1 className="text-5xl">{t("signInT")}</h1><p className="mt-4 text-lg text-paper/90">{t(email ? "signInIntro" : providers.google || providers.github ? "signInOther" : "signInClosed")}</p>
    {email && <form className="mt-8" action={async (f) => { if (await call("sign-in/magic-link", { email: String(f.get("email")), callbackURL: next, errorCallbackURL: "/sign-in" })) setNote("linkSent"); }}><label htmlFor="email" className="mb-1 block">{t("email")}</label><input id="email" name="email" type="email" required autoComplete="email" className="field" /><button className="act act-main mt-4" disabled={busy}>{t("sendLink")}</button></form>}
    <p role="status" className="mt-4 text-lamp">{note && t(note)}</p>{error && <p role="alert" className="mt-2 text-ember">{t(error)}</p>}
    {(providers.google || providers.github) && <>{email ? <p className="quiet my-5">{t("or")}</p> : <div className="mt-8" />}<div className="flex flex-wrap gap-3">{providers.google && <button type="button" className="act" onClick={() => void social("google")}>{t("withGoogle")}</button>}{providers.github && <button type="button" className="act" onClick={() => void social("github")}>{t("withGithub")}</button>}</div></>}</div></>;
}
