import { verifyBody } from "@kad/shared";
import { env } from "@/server/env";
import { settle } from "@/server/services";
/** Called by the Worker's timer, to send anything that is still waiting. */
export async function POST(request: Request) {
  const body = await request.text(); if (!(await verifyBody(env.internalSecret, body, request.headers.get("x-signature")))) return new Response(null, { status: 404 });
  return Response.json(await settle());
}
