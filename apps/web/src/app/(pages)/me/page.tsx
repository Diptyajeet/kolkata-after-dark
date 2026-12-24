import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Mine } from "@/components/mine";
import { getT } from "@/lib/lang";
import { getPerson } from "@/server/auth";
import { getDb } from "@/server/db";
import { ownMemories } from "@/server/memories";
export async function generateMetadata(): Promise<Metadata> { return { title: (await getT()).t("mine") }; }
export default async function MePage() {
  const person = await getPerson(); if (!person) redirect("/sign-in?next=/me");
  const rows = await ownMemories(await getDb(), person.id);
  return <Mine email={person.email} admin={person.admin} items={rows.map(({ memory: m, mediaKind, mediaStatus, peaks, seconds }) => ({ id: m.id, title: m.title, body: m.body, language: m.language, status: m.status, reason: m.reason, media: m.mediaId && mediaStatus === "ready" ? { id: m.mediaId, kind: mediaKind!, peaks: peaks ?? [], seconds: seconds ?? 0 } : null }))} />;
}
