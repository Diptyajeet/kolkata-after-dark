import { STEPS, verifyBody } from "@kad/shared";
import { z } from "zod";
import { getDb } from "@/server/db";
import { env } from "@/server/env";
import { BadFile, Gone, runStep } from "@/server/pipeline";
import { embedder, store } from "@/server/services";
import { traced } from "@/server/watch";
export const maxDuration = 60;
const input = z.object({ memoryId: z.string().max(40), step: z.enum(STEPS) });
/** Called only by the Workflow. 410 and 422 mean that trying again will not help. */
export async function POST(request: Request) {
  const body = await request.text(); if (!(await verifyBody(env.internalSecret, body, request.headers.get("x-signature")))) return new Response(null, { status: 404 });
  const { memoryId, step } = input.parse(JSON.parse(body));
  try { await traced("pipeline.step", { step }, async () => runStep({ db: await getDb(), store: store(), embed: embedder() }, memoryId, step)); return new Response(null, { status: 204 }); }
  catch (e) { return new Response(null, { status: e instanceof Gone ? 410 : e instanceof BadFile ? 422 : 500 }); }
}
