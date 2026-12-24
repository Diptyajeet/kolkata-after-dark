import type { DistrictRoom } from "./room";
export type Env = { ROOMS: DurableObjectNamespace<DistrictRoom>; FILES: R2Bucket; PROCESS: Workflow<{ memoryId: string; run: string }>; SITE_URL: string; INTERNAL_SECRET: string };
/** Calls the web server with a signature over the exact body. */
export async function callSite(env: Env, path: string, data: object): Promise<Response> {
  const { signBody } = await import("@kad/shared/token");
  const body = JSON.stringify(data);
  return fetch(`${env.SITE_URL}${path}`, { method: "POST", headers: { "content-type": "application/json", "x-signature": await signBody(env.INTERNAL_SECRET, body) }, body });
}
