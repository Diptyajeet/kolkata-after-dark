import "server-only";
/** Local runs need no setup. A real deployment must set its own secrets, or it stops here. */
export const isLocal = process.env.NODE_ENV !== "production" || process.env.KAD_LOCAL === "1";
function secret(name: string): string {
  const v = process.env[name];
  if (v && v.length >= 32) return v;
  if (isLocal) return `local-only-${name.toLowerCase()}-not-for-production`;
  throw new Error(`${name} must be set to at least 32 characters in production`);
}
export const env = {
  get siteUrl() { return (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""); },
  /** Origin of the Cloudflare Worker that holds files and live connections. */
  get edgeUrl() { return (process.env.EDGE_URL ?? (isLocal ? "http://127.0.0.1:8787" : "")).replace(/\/$/, ""); },
  get internalSecret() { return secret("INTERNAL_SECRET"); },
  get authSecret() { return secret("BETTER_AUTH_SECRET"); },
  get databaseUrl() { return process.env.DATABASE_URL ?? null; },
  get adminEmails() { return (process.env.ADMIN_EMAILS ?? (isLocal ? "admin@kolkata.test" : "")).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean); },
  get embedding() { const { EMBEDDING_URL: url, EMBEDDING_API_KEY: key, EMBEDDING_MODEL: model } = process.env; return url && key && model ? { url, key, model } : null; },
};
