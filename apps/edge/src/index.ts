import { cityEventSchema } from "@kad/shared/city";
import { isDistrict } from "@kad/shared/memory";
import { verifyBody, verifyToken } from "@kad/shared/token";
import { z } from "zod";
import { callSite, type Env } from "./env";
export { DistrictRoom } from "./room";
export { ProcessMemory } from "./process";

const none = () => new Response("Not found", { status: 404 });
const cors = (env: Env) => ({ "access-control-allow-origin": env.SITE_URL, "access-control-allow-methods": "PUT", "access-control-allow-headers": "content-type", "access-control-max-age": "600", vary: "origin" });

async function upload(request: Request, env: Env, token: string): Promise<Response> {
  const data = await verifyToken<{ key: string; type: string; bytes: number }>(env.INTERNAL_SECRET, "upload", token), size = Number(request.headers.get("content-length"));
  if (!data) return new Response("This upload link has expired", { status: 403, headers: cors(env) });
  if (!request.body || size !== data.bytes || request.headers.get("content-type") !== data.type) return new Response("The file does not match what was asked for", { status: 400, headers: cors(env) });
  await env.FILES.put(data.key, request.body, { httpMetadata: { contentType: data.type } });
  return new Response(null, { status: 204, headers: cors(env) });
}

const TYPES: Record<string, RegExp> = { "large.webp": /^image\/webp$/, "small.webp": /^image\/webp$/, sound: /^audio\/(webm|mp4|ogg)$/ };
/** Only files under public/ can be read here. They are copied there on approval and removed afterwards. */
async function media(request: Request, env: Env, id: string, name: string): Promise<Response> {
  const f = await env.FILES.get(`public/${id}/${name}`, { range: request.headers, onlyIf: request.headers });
  const type = f?.httpMetadata?.contentType ?? "";
  if (!f || !TYPES[name]?.test(type)) return none();
  const headers = new Headers({ "content-type": type, etag: f.httpEtag, "cache-control": "public, max-age=300", "accept-ranges": "bytes", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox", "cross-origin-resource-policy": "cross-origin" });
  if (!("body" in f)) return new Response(null, { status: 304, headers });
  if (request.headers.has("range") && f.range) {
    const r = f.range as { offset?: number; length?: number; suffix?: number }, start = r.suffix !== undefined ? f.size - r.suffix : r.offset ?? 0, end = r.suffix !== undefined ? f.size - 1 : start + (r.length ?? f.size - start) - 1;
    headers.set("content-range", `bytes ${start}-${end}/${f.size}`); headers.set("content-length", String(end - start + 1));
    return new Response(f.body, { status: 206, headers });
  }
  headers.set("content-length", String(f.size)); return new Response(f.body, { headers });
}

async function files(request: Request, env: Env, key: string): Promise<Response> {
  const t = await verifyToken<{ method: string; key: string }>(env.INTERNAL_SECRET, "file", request.headers.get("x-signature") ?? "");
  if (!t || t.method !== request.method || t.key !== key) return none();
  if (request.method === "PUT") { await env.FILES.put(key, request.body, { httpMetadata: { contentType: request.headers.get("content-type") ?? "application/octet-stream" } }); return new Response(null, { status: 204 }); }
  if (request.method === "DELETE") {
    // A key that ends in "/" removes everything below it.
    if (key.endsWith("/")) { const list = await env.FILES.list({ prefix: key }); if (list.objects.length) await env.FILES.delete(list.objects.map((o) => o.key)); } else await env.FILES.delete(key);
    return new Response(null, { status: 204 });
  }
  const f = await env.FILES.get(key); return f ? new Response(f.body, { headers: { "content-type": f.httpMetadata?.contentType ?? "application/octet-stream" } }) : none();
}

async function internal(request: Request, env: Env, path: string): Promise<Response> {
  const body = await request.text();
  if (!(await verifyBody(env.INTERNAL_SECRET, body, request.headers.get("x-signature")))) return none();
  if (path === "/internal/events") {
    const events = z.array(cityEventSchema).max(200).parse(JSON.parse(body));
    for (const id of new Set(events.map((e) => e.district))) await env.ROOMS.get(env.ROOMS.idFromName(id)).publish(events.filter((e) => e.district === id));
    return new Response(null, { status: 204 });
  }
  if (path === "/internal/process") {
    const p = z.object({ memoryId: z.string().max(40), run: z.string().max(40) }).parse(JSON.parse(body));
    // The same run asked for twice is one workflow.
    try { await env.PROCESS.create({ id: `${p.memoryId}-${p.run}`, params: p }); } catch (e) { if (!/exist/i.test(String(e))) throw e; }
    return new Response(null, { status: 204 });
  }
  return none();
}

export default {
  async fetch(request, env) {
    const { pathname: path, searchParams } = new URL(request.url), [, a, b, c] = path.split("/");
    if (path === "/health") return new Response("ok");
    if (a === "upload" && b) return request.method === "OPTIONS" ? new Response(null, { status: 204, headers: cors(env) }) : request.method === "PUT" ? upload(request, env, b) : none();
    if (a === "media" && b && c && /^[0-9a-f-]{36}$/.test(b) && (request.method === "GET" || request.method === "HEAD")) return media(request, env, b, c);
    if (a === "live" && isDistrict(b)) {
      if (request.headers.get("upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
      if (request.headers.get("origin") !== env.SITE_URL) return new Response("Wrong origin", { status: 403 });
      const t = await verifyToken<{ district: string }>(env.INTERNAL_SECRET, "live", searchParams.get("token") ?? "");
      return t?.district === b ? env.ROOMS.get(env.ROOMS.idFromName(b)).fetch(request) : new Response("Expired", { status: 403 });
    }
    if (path.startsWith("/internal/files/")) return files(request, env, decodeURIComponent(path.slice(16)));
    if (a === "internal" && request.method === "POST") return internal(request, env, path);
    return none();
  },
  async scheduled(_event, env) { await callSite(env, "/api/internal/outbox", {}); },
} satisfies ExportedHandler<Env>;
