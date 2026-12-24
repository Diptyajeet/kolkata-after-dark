import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Leave } from "@/components/leave";
import { getT } from "@/lib/lang";
import { getPerson } from "@/server/auth";
import { getDb } from "@/server/db";
import { ownMemory, takenAnchors } from "@/server/memories";
export async function generateMetadata(): Promise<Metadata> { return { title: (await getT()).t("leaveT") }; }
export default async function LeavePage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const db = await getDb(), person = await getPerson(), edit = (await searchParams).edit, m = edit && person ? await ownMemory(db, person.id, edit) : null;
  if (edit && !m) notFound();
  return <Leave key={m?.id ?? "new"} taken={await takenAnchors(db)} signedIn={!!person} editing={m && { id: m.id, mediaId: m.mediaId, words: { anchorId: m.anchorId, title: m.title, text: m.body, place: m.place, year: m.year ? String(m.year) : "", feeling: m.feeling ?? "", language: m.language, displayName: m.displayName ?? "", owns: false, agreed: false } }} />;
}
