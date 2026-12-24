"use client";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ANCHOR_BY_ID, ANCHORS, DISTRICTS, FEELINGS, SPOT_BY_ID, SPOTS, TEXT_LIMIT, type MemoryInput } from "@kad/shared";
import { digits, type Key } from "@/lib/i18n";
import { clearDraft, loadFile, loadWords, preparePhoto, prepareSound, saveFile, saveWords, sendMedia, type Attached } from "@/lib/media";
import { city, useCity } from "@/lib/store";
import { MemoryPanel } from "./memory-panel";
import { Player } from "./player";
import { useT } from "./lang";

type Words = { anchorId: string | null; title: string; text: string; place: string; year: string; feeling: string; language: "en" | "bn"; displayName: string; owns: boolean; agreed: boolean };
export type Editing = { id: string; words: Words; mediaId: string | null };
const STEPS = ["stepPlace", "stepWords", "stepMedia", "stepRelease"] as const;
const size = (s: string) => [...s].length;

export function Leave({ taken, signedIn, editing }: { taken: string[]; signedIn: boolean; editing: Editing | null }) {
  const { t, lang } = useT(), uid = useId(), head = useRef<HTMLHeadingElement>(null), first = useRef(true);
  const [step, setStep] = useState(0), [w, setW] = useState<Words>(editing?.words ?? { anchorId: null, title: "", text: "", place: "", year: "", feeling: "", language: lang, displayName: "", owns: false, agreed: false });
  const [file, setFile] = useState<Attached | null>(null), [keep, setKeep] = useState(editing?.mediaId ?? null), [busy, setBusy] = useState(false), [error, setError] = useState<Key | null>(null), [missing, setMissing] = useState(false), [done, setDone] = useState(false), [loaded, setLoaded] = useState(!!editing);
  const chosen = useCity((s) => s.placing?.chosen ?? null), set = <K extends keyof Words>(k: K, v: Words[K]) => setW((x) => ({ ...x, [k]: v }));
  const used = useMemo(() => new Set(taken.filter((a) => a !== editing?.words.anchorId)), [taken, editing]);

  useEffect(() => { if (editing) return; const d = loadWords<Words & { step: number }>(); if (d) { const { step: s, ...rest } = d; setW((x) => ({ ...x, ...rest, anchorId: rest.anchorId && !used.has(rest.anchorId) ? rest.anchorId : null })); setStep(Math.min(3, Math.max(0, s))); } void loadFile().then((f) => { if (f) setFile(f); setLoaded(true); }); }, [editing, used]);
  useEffect(() => { if (loaded && !editing && !done) saveWords({ ...w, step }); }, [w, step, loaded, editing, done]);
  // The city shows free places while this page is open.
  useEffect(() => { if (done) return; city.set({ placing: { chosen: w.anchorId, taken: used } }); }, [w.anchorId, used, done]);
  useEffect(() => () => { city.set({ placing: null }); city.camera({ type: "LEAVE" }); }, []);
  useEffect(() => { if (chosen && chosen !== w.anchorId) setW((x) => ({ ...x, anchorId: chosen })); }, [chosen]); // eslint-disable-line react-hooks/exhaustive-deps -- only a choice made in the city matters here
  useEffect(() => { if (w.anchorId && !done) city.camera({ type: "VISIT", id: w.anchorId }); }, [w.anchorId, done]);
  useEffect(() => { if (first.current) { first.current = false; return; } head.current?.focus(); }, [step, done]);

  const spot = w.anchorId ? ANCHOR_BY_ID.get(w.anchorId)?.spot ?? null : null, spotName = (id: string) => SPOT_BY_ID.get(id)![lang];
  const pickSpot = (id: string, after?: string | null) => { const free = ANCHORS.filter((a) => a.spot === id && !used.has(a.id)); if (!free.length) { setError("spotFull"); return; } setError(null); set("anchorId", free[(free.findIndex((a) => a.id === after) + 1 + free.length) % free.length]!.id); };
  const yearOk = w.year === "" || (/^\d{4}$/.test(w.year) && Number(w.year) >= 1900 && Number(w.year) <= new Date().getFullYear());
  const ok = [!!w.anchorId, !!w.title.trim() && !!w.text.trim() && !!w.place.trim() && size(w.text.trim()) <= TEXT_LIMIT && yearOk, true, w.owns && w.agreed][step]!;
  const go = (n: number) => { if (n > step && !ok) { setMissing(true); return; } setMissing(false); setError(null); setStep(n); };

  async function release() {
    if (!ok) { setMissing(true); return; }
    setBusy(true); setError(null);
    try {
      const mediaId = file ? await sendMedia(file) : keep;
      const input: MemoryInput = { anchorId: w.anchorId!, title: w.title.trim(), text: w.text.trim(), place: w.place.trim(), year: w.year ? Number(w.year) : null, feeling: (w.feeling || null) as MemoryInput["feeling"], language: w.language, displayName: w.displayName.trim() || null, ownsContent: true, peopleAgreed: true, mediaId };
      const r = await fetch(editing ? `/api/memories/${editing.id}` : "/api/memories", { method: editing ? "PUT" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) }), body = (await r.json()) as { id?: string; error?: string };
      if (!r.ok) throw new Error(body.error);
      const a = ANCHOR_BY_ID.get(input.anchorId)!, id = editing?.id ?? body.id!;
      city.set({ placing: null, own: { id, anchorId: a.id, x: a.x, y: a.y, z: a.z, title: input.title, kind: file?.kind ?? "text", sample: false }, arriving: new Set([...city.get().arriving, id]) });
      // Stay and watch it rise from the river and settle.
      city.camera({ type: "VISIT", id }); setDone(true); if (!editing) await clearDraft();
    } catch (e) { const code = (e as Error).message; setError(!navigator.onLine ? "e_offline" : code === "taken" ? "e_taken" : code === "too_many" ? "e_too_many" : code === "blocked" ? "e_blocked" : "e_other"); if (code === "taken") { set("anchorId", null); setStep(0); } }
    finally { setBusy(false); }
  }

  if (done) return <MemoryPanel id="done"><h1 ref={head} tabIndex={-1} className="text-4xl outline-none">{t("releasedT")}</h1><p className="mt-4 text-lg">{t("released")}</p><Link href="/me" className="act act-main mt-8">{t("seeMine")}</Link></MemoryPanel>;
  const field = (k: Key, name: "title" | "place" | "year" | "displayName", extra: React.InputHTMLAttributes<HTMLInputElement> = {}, bad = false, help?: string) => <div className="mt-5"><label htmlFor={uid + name} className="mb-1 block">{t(k)}</label><input id={uid + name} className="field" value={w[name]} onChange={(e) => set(name, e.target.value)} aria-invalid={bad || undefined} aria-describedby={bad || help ? `${uid}${name}-n` : undefined} {...extra} />{(bad || help) && <p id={`${uid}${name}-n`} className={bad ? "mt-1 text-ember" : "quiet mt-1"}>{bad ? t("need") : help}</p>}</div>;
  const remaining = TEXT_LIMIT - size(w.text);
  return (
    <MemoryPanel id="leave" wide>
      <p className="quiet">{t("leaveT")} · {t("step", { n: step + 1 })}</p>
      <div aria-hidden className="mb-6 mt-2 flex gap-1.5">{STEPS.map((k, i) => <span key={k} className={`h-px grow ${i <= step ? "bg-lamp" : "bg-line"}`} />)}</div>
      <h1 ref={head} tabIndex={-1} className="text-3xl outline-none tall:text-4xl">{t(STEPS[step]!)}</h1>
      <form noValidate onSubmit={(e) => { e.preventDefault(); if (step < 3) go(step + 1); else if (signedIn) void release(); }}>
        {step === 0 && <>
          <p className="mt-3 text-paper/90">{t("placeHelp")}</p>
          <label htmlFor={uid + "spot"} className="mb-1 mt-5 block">{t("placeList")}</label>
          <select id={uid + "spot"} className="field" value={spot ?? ""} onChange={(e) => e.target.value && pickSpot(e.target.value)}><option value="">{t("noneChosen")}</option>{DISTRICTS.map((d) => <optgroup key={d} label={t(`d_${d}`)}>{SPOTS.filter((s) => s.district === d).map((s) => <option key={s.id} value={s.id}>{s[lang]}</option>)}</optgroup>)}</select>
          <p className="mt-4 font-memory text-lg" role="status">{spot ? t("chosen", { place: spotName(spot) }) : ""}</p>
          {spot && <button type="button" className="act mt-3" onClick={() => pickSpot(spot, w.anchorId)}>{t("anotherSpot")}</button>}
          {missing && !w.anchorId && <p className="mt-3 text-ember" role="alert">{t("noneChosen")}</p>}
        </>}
        {step === 1 && <>
          <fieldset className="mt-5"><legend className="mb-1">{t("memLang")}</legend><div className="flex gap-6">{([["en", "English"], ["bn", "বাংলা"]] as const).map(([v, n]) => <label key={v} lang={v} className="flex min-h-9 items-center gap-2"><input type="radio" name="language" className="size-4 accent-lamp" checked={w.language === v} onChange={() => set("language", v)} />{n}</label>)}</div></fieldset>
          {field("memTitle", "title", { maxLength: 80, lang: w.language, required: true }, missing && !w.title.trim())}
          <div className="mt-5"><label htmlFor={uid + "text"} className="mb-1 block">{t("memText")}</label><textarea id={uid + "text"} lang={w.language} required rows={6} className="field memory-text" value={w.text} onChange={(e) => set("text", e.target.value)} aria-invalid={remaining < 0 || (missing && !w.text.trim()) || undefined} aria-describedby={uid + "count"} /><p id={uid + "count"} className={remaining < 0 || (missing && !w.text.trim()) ? "text-ember" : "quiet"}>{missing && !w.text.trim() ? t("need") : t("left", { n: remaining })}</p></div>
          {field("memPlace", "place", { maxLength: 80, lang: w.language, required: true }, missing && !w.place.trim())}
          <div className="grid gap-x-5 tall:grid-cols-2">{field("memYear", "year", { inputMode: "numeric", maxLength: 4 }, missing && !yearOk)}
            <div className="mt-5"><label htmlFor={uid + "feel"} className="mb-1 block">{t("memFeeling")}</label><select id={uid + "feel"} className="field" value={w.feeling} onChange={(e) => set("feeling", e.target.value)}><option value="">{t("noFeeling")}</option>{FEELINGS.map((f) => <option key={f} value={f}>{t(`f_${f}`)}</option>)}</select></div></div>
        </>}
        {step === 2 && <Media file={file} kept={!!keep && !file} onChange={(f) => { setFile(f); setKeep(null); if (!editing) void saveFile(f); }} />}
        {step === 3 && <>
          {field("showName", "displayName", { maxLength: 60, autoComplete: "off" }, false, t("showNameHelp"))}
          {(["owns", "agreed"] as const).map((k) => <label key={k} className="mt-5 flex min-h-9 items-start gap-3"><input type="checkbox" className="mt-1 size-5 accent-lamp" checked={w[k]} onChange={(e) => set(k, e.target.checked)} aria-invalid={(missing && !w[k]) || undefined} /><span>{t(k)}{missing && !w[k] && <span className="block text-ember">{t("need")}</span>}</span></label>)}
          <p className="mt-6 border-l-2 border-lamp pl-3 text-paper/90">{t(editing ? "editNote" : "readFirst")}</p>
        </>}
        {error && <p className="mt-5 text-ember" role="alert">{t(error)}</p>}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {step > 0 && <button type="button" className="act" onClick={() => go(step - 1)} disabled={busy}>{t("goBack")}</button>}
          {step < 3 ? <button className="act act-main">{t("goOn")}</button> : signedIn ? <button className="act act-main" disabled={busy}>{t(busy ? "releasing" : editing ? "saveChanges" : "release")}</button> : <Link href="/sign-in?next=/leave" className="act act-main">{t("signInFirst")}</Link>}
          {!editing && <span className="quiet">{t("draftKept")}</span>}
        </div>
      </form>
    </MemoryPanel>
  );
}

function Media({ file, kept, onChange }: { file: Attached | null; kept: boolean; onChange(f: Attached | null): void }) {
  const { t, lang } = useT(), [busy, setBusy] = useState(false), [error, setError] = useState<Key | null>(null), [left, setLeft] = useState<number | null>(null), rec = useRef<MediaRecorder | null>(null), url = useMemo(() => (file ? URL.createObjectURL(file.blob) : null), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => () => { if (rec.current?.state === "recording") { rec.current.onstop = null; rec.current.stop(); rec.current.stream.getTracks().forEach((x) => x.stop()); } }, []);
  const prepare = async (run: () => Promise<Attached>, bad: Key) => { setBusy(true); setError(null); try { onChange(await run()); } catch { setError(bad); } finally { setBusy(false); } };
  async function record() {
    setError(null);
    let stream: MediaStream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { setError("micBlocked"); return; }
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((x) => MediaRecorder.isTypeSupported(x)), r = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 64_000 }), parts: Blob[] = []; rec.current = r;
    const end = performance.now() + 60_000, clock = setInterval(() => { const s = Math.ceil((end - performance.now()) / 1000); setLeft(s); if (s <= 0 && r.state === "recording") r.stop(); }, 200);
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); }; r.onstop = () => { clearInterval(clock); setLeft(null); stream.getTracks().forEach((x) => x.stop()); void prepare(() => prepareSound(new Blob(parts, { type: r.mimeType })), "micBlocked"); }; setLeft(60); r.start();
  }
  return <div className="mt-6">
    {file && url ? <>{file.kind === "photo" ? // eslint-disable-next-line @next/next/no-img-element -- a picture still on this device
      <img src={url} alt="" className="max-h-72 w-auto max-w-full" /> : <Player src={url} peaks={file.peaks} seconds={file.seconds} label={t("record")} play={t("playSound")} pause={t("pauseSound")} />}<button type="button" className="act mt-4" onClick={() => onChange(null)}>{t("removeMedia")}</button></>
      : kept ? <button type="button" className="act" onClick={() => onChange(null)}>{t("removeMedia")}</button>
      : left !== null ? <button type="button" className="act act-main" onClick={() => rec.current?.stop()}>{t("stopRecord", { n: left })}</button>
      : <div className="grid gap-6"><div><label className={`act has-focus-visible:outline-2 has-focus-visible:outline-lamp ${busy ? "opacity-50" : ""}`}><input type="file" accept="image/jpeg,image/png,image/webp,image/heic" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void prepare(() => preparePhoto(f), "badPhoto"); }} />{t("addPhoto")}</label><p className="quiet mt-2">{t("photoNote")}</p></div><div><button type="button" className="act" disabled={busy} onClick={() => void record()}>{t("record")}</button><p className="quiet mt-2">{digits(lang, t("recordNote"))}</p></div></div>}
    <p role="status" className="mt-3">{busy ? t("preparing") : ""}</p>{error && <p role="alert" className="text-ember">{t(error)}</p>}
  </div>;
}
