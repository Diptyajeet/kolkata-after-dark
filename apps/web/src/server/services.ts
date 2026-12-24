import "server-only";
import { randomUUID } from "node:crypto";
import { signBody, type CityEvent } from "@kad/shared";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "./db";
import { memory, pipelineStep } from "./db/schema";
import { env } from "./env";
import { edgeStore, syncFiles } from "./files";
import { flushOutbox, type Embedder } from "./memories";
import { reportError } from "./watch";

export const store = () => edgeStore(env.edgeUrl, env.internalSecret);
async function callEdge(path: string, data: unknown) {
  const body = JSON.stringify(data), r = await fetch(`${env.edgeUrl}${path}`, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(8000), headers: { "x-signature": await signBody(env.internalSecret, body) }, body });
  if (!r.ok) throw new Error(`Edge answered ${r.status} for ${path}`);
}
export const sendEvents = (events: CityEvent[]) => callEdge("/internal/events", events);
export const startProcessing = (memoryId: string) => callEdge("/internal/process", { memoryId, run: randomUUID().slice(0, 8) });
/** Starts memories whose first request to the Worker was lost. Once a step has run, the Workflow does the counting. */
export async function restartLost(start = startProcessing): Promise<number> {
  const db = await getDb(), rows = await db.select({ id: memory.id }).from(memory).where(and(eq(memory.status, "received"), sql`${memory.updatedAt} < now() - interval '1 minute'`, sql`NOT EXISTS (SELECT 1 FROM ${pipelineStep} s WHERE s.memory_id = ${memory.id})`)).limit(5);
  for (const r of rows) await start(r.id);
  return rows.length;
}
/** Sends waiting events and makes public files match. Runs after each change, and again on a timer. */
export async function settle() {
  const db = await getDb(), sent = await flushOutbox(db, sendEvents);
  try { await syncFiles(db, store()); } catch (e) { reportError(e, { during: "syncFiles" }); }
  try { await restartLost(); } catch (e) { reportError(e, { during: "restartLost" }); }
  return sent;
}
/** Search by meaning exists only when a model is set. Any service with the common /embeddings format works. */
export function embedder(): Embedder | null {
  const e = env.embedding; if (!e) return null;
  return async (input) => {
    const r = await fetch(e.url, { method: "POST", signal: AbortSignal.timeout(8000), headers: { "content-type": "application/json", authorization: `Bearer ${e.key}` }, body: JSON.stringify({ model: e.model, input, dimensions: 1024 }) });
    if (!r.ok) throw new Error(`Embedding service answered ${r.status}`);
    const v = ((await r.json()) as { data?: { embedding?: number[] }[] }).data?.[0]?.embedding;
    if (v?.length !== 1024) throw new Error("The embedding model must return 1024 numbers");
    return v;
  };
}
