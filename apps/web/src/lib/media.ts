"use client";
export type Attached = { kind: "photo"; blob: Blob } | { kind: "sound"; blob: Blob; seconds: number; peaks: number[] };
let worker: Worker | null = null, next = 1;
function ask<R>(message: object, transfer: Transferable[] = []): Promise<R> {
  worker ??= new Worker(new URL("./media.worker.ts", import.meta.url), { type: "module" }); const w = worker, id = next++;
  return new Promise((done, bad) => { const on = (e: MessageEvent) => { if (e.data.id !== id) return; w.removeEventListener("message", on); if (e.data.failed) bad(new Error("unreadable")); else done(e.data as R); }; w.addEventListener("message", on); w.postMessage({ id, ...message }, transfer); });
}
export async function preparePhoto(file: Blob): Promise<Attached> { return { kind: "photo", blob: (await ask<{ blob: Blob }>({ photo: file })).blob }; }
export async function prepareSound(raw: Blob): Promise<Attached> {
  const context = new AudioContext();
  try { const audio = await context.decodeAudioData(await raw.arrayBuffer()), samples = audio.getChannelData(0).slice(); const { peaks } = await ask<{ peaks: number[] }>({ samples }, [samples.buffer]); return { kind: "sound", blob: new Blob([raw], { type: raw.type.split(";")[0] }), seconds: Math.min(60.9, audio.duration), peaks }; }
  finally { void context.close(); }
}
export async function sendMedia(a: Attached): Promise<string> {
  const post = (url: string, data: object) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
  const r = await post("/api/uploads", { kind: a.kind, bytes: a.blob.size, type: a.blob.type }); if (!r.ok) throw new Error(((await r.json()) as { error: string }).error);
  const { id, url } = (await r.json()) as { id: string; url: string }, put = await fetch(url, { method: "PUT", headers: { "content-type": a.blob.type }, body: a.blob }); if (!put.ok) throw new Error("upload");
  const done = await post(`/api/uploads/${id}`, a.kind === "sound" ? { seconds: a.seconds, peaks: a.peaks } : {}); if (!done.ok) throw new Error("upload"); return id;
}
/* Drafts: words in localStorage, the file in IndexedDB. */
const WORDS = "kad:draft";
export const loadWords = <T,>(): T | null => { try { return JSON.parse(localStorage.getItem(WORDS) ?? "null") as T | null; } catch { return null; } };
export const saveWords = (v: unknown) => { try { localStorage.setItem(WORDS, JSON.stringify(v)); } catch { /* Private mode: the draft lasts as long as the page. */ } };
const db = () => new Promise<IDBDatabase>((ok, bad) => { const r = indexedDB.open("kad", 1); r.onupgradeneeded = () => r.result.createObjectStore("draft"); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
async function withStore<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> { try { const d = await db(); return await new Promise<T>((ok, bad) => { const r = run(d.transaction("draft", mode).objectStore("draft")); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); }); } catch { return null; } }
export const loadFile = () => withStore<Attached | undefined>("readonly", (s) => s.get("file"));
export const saveFile = (a: Attached | null) => withStore("readwrite", (s) => (a ? s.put(a, "file") : s.delete("file")) as IDBRequest);
export async function clearDraft() { try { localStorage.removeItem(WORDS); } catch { /* nothing kept */ } await saveFile(null); }
