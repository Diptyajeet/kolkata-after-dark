"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Status } from "@kad/shared";
function useCall() {
  const router = useRouter(), [busy, setBusy] = useState(false), [error, setError] = useState("");
  return { busy, error, call: async (path: string, method: string, data?: object) => { setBusy(true); setError(""); try { const r = await fetch(path, { method, ...(data ? { headers: { "content-type": "application/json" }, body: JSON.stringify(data) } : {}) }); if (!r.ok) setError(`Not saved (${((await r.json()) as { error: string }).error})`); router.refresh(); } catch { setError("Not saved. Check the connection."); } finally { setBusy(false); } } };
}
export function AdminMemory({ id, status, featured }: { id: string; status: Status; featured: boolean }) {
  const { busy, error, call } = useCall(), [reason, setReason] = useState(""), act = (data: object) => void call(`/api/admin/memories/${id}`, "POST", data), short = reason.trim().length < 3;
  if (status === "received") return <button type="button" className="line" disabled={busy} onClick={() => act({ action: "retry" })}>Try again{error}</button>;
  return <div className="mt-3">{status === "checking" && <button type="button" className="act act-main w-full" disabled={busy} onClick={() => act({ action: "approve" })}>Approve and light it</button>}
    <label className="mt-4 block text-sm" htmlFor={`why-${id}`}>Reason, shown to the contributor</label><textarea id={`why-${id}`} rows={2} maxLength={300} className="field" value={reason} onChange={(e) => setReason(e.target.value)} />
    <div className="mt-2 flex flex-wrap gap-2"><button type="button" className="act" disabled={busy || short} onClick={() => act({ action: "request_change", reason })}>Ask for a change</button><button type="button" className="act" disabled={busy || short} onClick={() => act({ action: "reject", reason })}>Reject</button></div>
    {status === "live" && <button type="button" className="line mt-3" disabled={busy} onClick={() => act({ action: "feature", on: !featured })}>{featured ? "Stop featuring" : "Feature it"}</button>}{error && <p role="alert" className="mt-2 text-ember">{error}</p>}</div>;
}
export function CloseReport({ id }: { id: string }) { const { busy, error, call } = useCall(); return <button type="button" className="line mt-3" disabled={busy} onClick={() => void call(`/api/admin/reports/${id}`, "DELETE")}>Close, nothing wrong {error}</button>; }
export function PersonButton({ id, blocked }: { id: string; blocked: boolean }) { const { busy, error, call } = useCall(); return <button type="button" className="line mt-4 text-dim" disabled={busy} onClick={() => void call(`/api/admin/people/${id}`, "POST", { blocked: !blocked })}>{blocked ? "Unblock this person" : "Block this person"} {error}</button>; }
export function ThreadForm({ thread }: { thread: { id: string; titleEn: string; titleBn: string; memories: string[] } | null }) {
  const { busy, error, call } = useCall(), key = thread?.id ?? "new";
  return <form action={(f) => { const id = thread?.id ?? String(f.get("id")); void call(`/api/admin/threads/${id}`, "PUT", { titleEn: f.get("en"), titleBn: f.get("bn"), memories: String(f.get("memories")).split(/\s+/).filter(Boolean) }); }}><h3 className="text-xl">{thread ? thread.titleEn : "New thread"}</h3>
    {!thread && <><label className="mt-2 block text-sm" htmlFor={`${key}-id`}>Short name for the address</label><input id={`${key}-id`} name="id" required pattern="[a-z0-9\-]{2,40}" className="field" /></>}
    <label className="mt-2 block text-sm" htmlFor={`${key}-en`}>English title</label><input id={`${key}-en`} name="en" required maxLength={60} defaultValue={thread?.titleEn} className="field" /><label className="mt-2 block text-sm" htmlFor={`${key}-bn`}>Bengali title</label><input id={`${key}-bn`} name="bn" lang="bn" required maxLength={60} defaultValue={thread?.titleBn} className="field" /><label className="mt-2 block text-sm" htmlFor={`${key}-m`}>Memory ids in order, one on each line</label><textarea id={`${key}-m`} name="memories" rows={4} defaultValue={thread?.memories.join("\n")} className="field font-mono text-sm" />
    <div className="mt-2 flex gap-2"><button className="act" disabled={busy}>Save</button>{thread && <button type="button" className="act text-dim" disabled={busy} onClick={() => { if (confirm(`Delete the thread “${thread.titleEn}”? The memories stay.`)) void call(`/api/admin/threads/${thread.id}`, "DELETE"); }}>Delete</button>}</div>{error && <p role="alert" className="text-ember">{error}</p>}</form>;
}
