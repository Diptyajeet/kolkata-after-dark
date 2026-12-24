/* eslint-disable @next/next/no-img-element -- private previews must not pass through a public image cache */
import type { Metadata } from "next";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { AdminMemory, CloseReport, PersonButton, ThreadForm } from "@/components/admin";
import { getPerson } from "@/server/auth";
import { getDb } from "@/server/db";
import { media, memory, moderationEvent, pipelineStep, report, thread, threadMemory, user } from "@/server/db/schema";
export const metadata: Metadata = { title: "Moderation", robots: { index: false } };
/** For moderators, in English only. Everyone else is told that the page does not exist. */
export default async function AdminPage() {
  const person = await getPerson(); if (!person?.admin) notFound();
  const db = await getDb(), row = { m: memory, f: media, email: user.email, blocked: user.blocked };
  const from = () => db.select(row).from(memory).leftJoin(media, eq(media.id, memory.mediaId)).leftJoin(user, eq(user.id, memory.userId));
  const [queue, stuck, reports, threads, links, log, blocked] = await Promise.all([
    from().where(eq(memory.status, "checking")).orderBy(asc(memory.createdAt)).limit(50),
    db.select({ step: pipelineStep, title: memory.title }).from(pipelineStep).innerJoin(memory, eq(memory.id, pipelineStep.memoryId)).where(inArray(pipelineStep.status, ["failed", "gave_up"])).orderBy(desc(pipelineStep.updatedAt)).limit(30),
    db.select({ r: report, m: memory }).from(report).innerJoin(memory, eq(memory.id, report.memoryId)).where(eq(report.status, "open")).orderBy(asc(report.createdAt)).limit(50),
    db.select().from(thread).orderBy(asc(thread.id)), db.select().from(threadMemory).orderBy(asc(threadMemory.position)), db.select().from(moderationEvent).orderBy(desc(moderationEvent.id)).limit(40), db.select({ id: user.id, email: user.email }).from(user).where(eq(user.blocked, true)).limit(50)]);
  // Memories with the most warning signs come first. The order is the only thing the signs change.
  queue.sort((a, b) => b.m.checks.length - a.m.checks.length || +a.m.createdAt - +b.m.createdAt);
  const h2 = "mt-16 mb-4 border-t border-line pt-6 text-3xl";
  return <div lang="en"><h1 className="text-5xl">Moderation</h1>
    <h2 className="mb-4 mt-10 text-3xl">Waiting to be read ({queue.length})</h2>{queue.length === 0 && <p className="text-dim">Nothing is waiting.</p>}
    <ul>{queue.map(({ m, f, email, blocked: b }) => <li key={m.id} data-queue={m.id} className="grid gap-x-10 gap-y-4 border-b border-line py-7 lg:grid-cols-[1fr_20rem]"><div><h3 lang={m.language} className="text-2xl">{m.title}</h3><p lang={m.language} className="memory-text mt-2">{m.body}</p>{f?.kind === "photo" && f.status === "ready" && <img src={`/api/media/${f.id}/large.webp`} alt="Photo to check" className="mt-4 max-h-96 w-auto max-w-full" />}{f?.kind === "sound" && f.status === "ready" && <audio controls preload="none" src={`/api/media/${f.id}/sound`} className="mt-4 w-full max-w-md" />}<p className="quiet mt-3">{[m.place, m.year, m.feeling, m.displayName ? `shown as ${m.displayName}` : "anonymous to the public"].filter(Boolean).join(" · ")}</p>{m.checks.length > 0 && <ul className="mt-3 text-ember">{m.checks.map((c) => <li key={c.name}>{c.note}</li>)}</ul>}</div><div><p className="quiet break-all">{email}</p><AdminMemory id={m.id} status={m.status} featured={m.featured} />{m.userId && m.userId !== person.id && <PersonButton id={m.userId} blocked={!!b} />}</div></li>)}</ul>
    <h2 className={h2}>Reports ({reports.length})</h2>{reports.length === 0 && <p className="text-dim">No open reports.</p>}<ul>{reports.map(({ r, m }) => <li key={r.id} data-report={r.id} className="grid gap-x-10 border-b border-line py-5 lg:grid-cols-[1fr_20rem]"><div><p className="text-ember">{r.reason}{r.detail && `: ${r.detail}`}</p><h3 lang={m.language} className="mt-2 text-xl">{m.title}</h3><p lang={m.language} className="memory-text">{m.body}</p></div><div>{m.status === "live" && <AdminMemory id={m.id} status={m.status} featured={m.featured} />}<CloseReport id={r.id} /></div></li>)}</ul>
    <h2 className={h2}>Processing problems ({stuck.length})</h2>{stuck.length === 0 && <p className="text-dim">Everything finished.</p>}<ul>{stuck.map(({ step: s, title }) => <li key={s.memoryId + s.step} className="flex flex-wrap items-center gap-x-6 border-b border-line py-3"><span>{title}</span><span className="text-ember">{s.step}: {s.error}</span><span className="quiet">{s.status === "gave_up" ? "stopped" : "will try again"}, {s.attempts} tries</span><AdminMemory id={s.memoryId} status="received" featured={false} /></li>)}</ul>
    <h2 className={h2}>Threads</h2><div className="grid gap-10 lg:grid-cols-2">{[...threads, null].map((x) => <ThreadForm key={x?.id ?? "new"} thread={x && { id: x.id, titleEn: x.titleEn, titleBn: x.titleBn, memories: links.filter((l) => l.threadId === x.id).map((l) => l.memoryId) }} />)}</div>
    {blocked.length > 0 && <><h2 className={h2}>Blocked people</h2><ul>{blocked.map((p) => <li key={p.id} className="flex items-center gap-5"><span>{p.email}</span><PersonButton id={p.id} blocked /></li>)}</ul></>}
    <h2 className={h2}>Log</h2><table className="w-full text-left text-sm"><thead><tr className="text-dim"><th className="py-1 pr-4 font-normal">When</th><th className="pr-4 font-normal">Action</th><th className="pr-4 font-normal">Target</th><th className="font-normal">Detail</th></tr></thead><tbody>{log.map((e) => <tr key={e.id} className="border-t border-line"><td className="whitespace-nowrap py-1.5 pr-4">{e.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td><td className="pr-4">{e.action}</td><td className="pr-4">{e.target}</td><td className="break-all">{Object.keys(e.detail).length ? JSON.stringify(e.detail) : ""}</td></tr>)}</tbody></table></div>;
}
