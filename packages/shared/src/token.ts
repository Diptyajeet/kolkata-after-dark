/** Small signed tokens (HMAC-SHA256) that work in Node, Workers and the browser through Web Crypto. */
const enc = new TextEncoder();
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const key = (secret: string) => crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

/** `use` keeps a token made for one job from being accepted for another. */
export async function signToken<T extends object>(secret: string, use: string, data: T, ttlSeconds: number, now = Date.now()): Promise<string> {
  const body = b64(enc.encode(JSON.stringify({ ...data, use, exp: Math.floor(now / 1000) + ttlSeconds })));
  return `${body}.${b64(await crypto.subtle.sign("HMAC", await key(secret), enc.encode(body)))}`;
}

export async function verifyToken<T extends object>(secret: string, use: string, token: string, now = Date.now()): Promise<T | null> {
  try {
    const [body, sig, extra] = token.split(".");
    if (!body || !sig || extra !== undefined) return null;
    if (!(await crypto.subtle.verify("HMAC", await key(secret), unb64(sig), enc.encode(body)))) return null;
    const data = JSON.parse(new TextDecoder().decode(unb64(body))) as T & { use: string; exp: number };
    return data.use === use && data.exp > now / 1000 ? data : null;
  } catch {
    return null;
  }
}

/** Server-to-server calls sign the exact body as well as the time. */
export async function signBody(secret: string, body: string, now = Date.now()): Promise<string> {
  const hash = b64(await crypto.subtle.digest("SHA-256", enc.encode(body)));
  return signToken(secret, "internal", { hash }, 120, now);
}
export async function verifyBody(secret: string, body: string, token: string | null, now = Date.now()): Promise<boolean> {
  if (!token) return false;
  const data = await verifyToken<{ hash: string }>(secret, "internal", token, now);
  return data !== null && data.hash === b64(await crypto.subtle.digest("SHA-256", enc.encode(body)));
}
