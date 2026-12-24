import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { isLocal } from "./env";
/** False on a deployment that has no email key yet. The sign-in page then says so. */
export const canMail = () => isLocal || !!(process.env.EMAIL_API_KEY && process.env.EMAIL_FROM);
/** Email through Resend when a key is set. Locally the message is printed and kept in .data/mail. */
export async function sendMail(to: string, subject: string, text: string) {
  const { EMAIL_API_KEY: key, EMAIL_FROM: from } = process.env;
  if (key && from) { const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ from, to, subject, text }) }); if (!r.ok) throw new Error(`Email service answered ${r.status}`); return; }
  if (!isLocal) throw new Error("EMAIL_API_KEY and EMAIL_FROM must be set in production");
  console.log(`\nEmail to ${to}\n${subject}\n${text}\n`);
  const dir = path.join(process.env.KAD_DATA_DIR ? path.dirname(process.env.KAD_DATA_DIR) : path.join(process.cwd(), ".data"), "mail"); await mkdir(dir, { recursive: true }); await writeFile(path.join(dir, `${to.replace(/[^\w.@-]/g, "_")}.txt`), text);
}
