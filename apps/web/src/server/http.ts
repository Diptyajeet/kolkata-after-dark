import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { getPerson, type Person } from "./auth";
import { getDb, type Db } from "./db";
import { requestLimit } from "./db/schema";
import { env } from "./env";
import { Refused } from "./memories";
import { reportError } from "./watch";

/** The caller, as a hash that changes every day. The address itself is never stored. */
export function callerHash(request: Request): string {
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  return createHash("sha256").update(`${env.authSecret}:${new Date().toISOString().slice(0, 10)}:${ip}`).digest("base64url").slice(0, 24);
}
export async function underLimit(db: Db, key: string, max: number, seconds: number): Promise<boolean> {
  const start = sql`to_timestamp(floor(extract(epoch from now()) / ${seconds}) * ${seconds})`;
  const [r] = await db.insert(requestLimit).values({ key, windowStart: start as never, count: 1 }).onConflictDoUpdate({ target: requestLimit.key, set: { count: sql`CASE WHEN ${requestLimit.windowStart} = excluded.window_start THEN ${requestLimit.count} + 1 ELSE 1 END`, windowStart: sql`excluded.window_start` } }).returning({ count: requestLimit.count });
  return r!.count <= max;
}
const CODES = { not_found: 404, taken: 409, not_allowed: 409, not_ready: 409, too_many: 429, sign_in: 401, bad_input: 400 } as const;
export const fail = (code: keyof typeof CODES) => NextResponse.json({ error: code }, { status: CODES[code] });
type Access = "anyone" | "person" | "admin";
type Given<A extends Access, S> = { request: Request; db: Db; person: A extends "anyone" ? Person | null : Person; input: S; params: Record<string, string> };

/**
 * Every route is made here, so none can forget a check: origin, sign-in, permission, limit, then input.
 * Admin routes answer "not found" to others, which does not reveal that they exist.
 */
export function route<A extends Access, S = undefined>(o: { access: A; limit: [name: string, max: number, seconds: number]; input?: z.ZodType<S>; run(g: Given<A, S>): Promise<Response | object | void> }) {
  return async (request: Request, ctx: { params: Promise<Record<string, string>> }): Promise<Response> => {
    try {
      if (request.method !== "GET" && request.headers.get("origin") !== env.siteUrl) return fail("not_found");
      const db = await getDb(), person = await getPerson();
      if (o.access !== "anyone" && !person) return o.access === "admin" ? fail("not_found") : fail("sign_in");
      if (o.access === "admin" && !person!.admin) return fail("not_found");
      if (o.access === "person" && person!.blocked && request.method !== "GET" && request.method !== "DELETE") return NextResponse.json({ error: "blocked" }, { status: 403 });
      if (!(await underLimit(db, `${o.limit[0]}:${person?.id ?? callerHash(request)}`, o.limit[1], o.limit[2]))) return fail("too_many");
      let input = undefined as S;
      if (o.input) { const text = await request.text(); if (text.length > 20_000) return fail("bad_input"); let json: unknown; try { json = JSON.parse(text); } catch { return fail("bad_input"); } const r = o.input.safeParse(json); if (!r.success) return NextResponse.json({ error: "bad_input", fields: r.error.issues.map((i) => i.path.join(".")) }, { status: 400 }); input = r.data; }
      const out = await o.run({ request, db, person: person as Given<A, S>["person"], input, params: (await ctx.params) ?? {} });
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true }, { headers: { "cache-control": "no-store" } });
    } catch (e) { if (e instanceof Refused) return fail(e.code); reportError(e, { path: new URL(request.url).pathname }); return NextResponse.json({ error: "server" }, { status: 500 }); }
  };
}
