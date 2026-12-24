import { NextResponse, type NextRequest } from "next/server";
/** A strict policy for every page. Files and live connections may only use the Worker's address. */
export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID()), dev = process.env.NODE_ENV === "development", edge = process.env.EDGE_URL ?? "http://127.0.0.1:8787", ws = edge.replace(/^http/, "ws");
  const csp = [`default-src 'self'`, `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' blob: data: ${edge}`, `media-src 'self' blob: ${edge}`, `connect-src 'self' ${edge} ${ws}${dev ? " ws:" : ""}`, `worker-src 'self' blob:`, `font-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`].join("; ");
  const headers = new Headers(request.headers); headers.set("x-nonce", nonce); headers.set("content-security-policy", csp);
  const response = NextResponse.next({ request: { headers } }); response.headers.set("content-security-policy", csp); return response;
}
export const config = { matcher: [{ source: "/((?!api|_next/static|_next/image|stills|icon.svg).*)" }] };
