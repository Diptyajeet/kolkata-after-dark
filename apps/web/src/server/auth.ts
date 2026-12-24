import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { magicLink } from "better-auth/plugins/magic-link";
import { headers } from "next/headers";
import { cache } from "react";
import { getDb } from "./db";
import * as schema from "./db/schema";
import { env } from "./env";
import { sendMail } from "./mail";

const provider = (id: string) => { const clientId = process.env[`${id}_CLIENT_ID`], clientSecret = process.env[`${id}_CLIENT_SECRET`]; return clientId && clientSecret ? { clientId, clientSecret } : undefined; };
export const providers = () => ({ google: !!provider("GOOGLE"), github: !!provider("GITHUB") });
async function make() {
  const db = await getDb(), google = provider("GOOGLE"), github = provider("GITHUB"), secure = env.siteUrl.startsWith("https://");
  return betterAuth({
    database: drizzleAdapter(db, { provider: "pg", schema }), secret: env.authSecret, baseURL: env.siteUrl, trustedOrigins: [env.siteUrl],
    socialProviders: { ...(google ? { google } : {}), ...(github ? { github } : {}) },
    user: { additionalFields: { blocked: { type: "boolean", required: false, defaultValue: false, input: false } } },
    session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
    rateLimit: { enabled: true, storage: "database", window: 60, max: 60 },
    advanced: { useSecureCookies: secure, defaultCookieAttributes: { sameSite: "lax", httpOnly: true, secure } },
    telemetry: { enabled: false },
    plugins: [magicLink({ expiresIn: 600, storeToken: "hashed", rateLimit: { window: 60, max: 5 }, sendMagicLink: ({ email, url }) => sendMail(email, "Your link to Kolkata After Dark", `Open this link to sign in. It works once, for ten minutes.\n\n${url}\n\nIf you did not ask for it, you can ignore this message.`) })],
  });
}
const hold = globalThis as typeof globalThis & { __kadAuth?: ReturnType<typeof make> };
export const getAuth = () => (hold.__kadAuth ??= make());
export type Person = { id: string; email: string; name: string; admin: boolean; blocked: boolean };
export const getPerson = cache(async (): Promise<Person | null> => {
  const s = await (await getAuth()).api.getSession({ headers: await headers() }); if (!s) return null;
  // The address must be proved before it can open the moderation pages.
  return { id: s.user.id, email: s.user.email, name: s.user.name, blocked: !!s.user.blocked, admin: s.user.emailVerified && !s.user.blocked && env.adminEmails.includes(s.user.email.toLowerCase()) };
});
