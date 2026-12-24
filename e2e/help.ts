import { expect, test as base, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
const data = path.resolve("apps/web/.data", process.env.BASE_URL ? "" : "e2e"), mail = (who: string) => path.join(data, "mail", `${who}.txt`);
export const state = (who: "writer" | "admin") => path.resolve("test-results", ".auth", `${who}.json`);
export async function signIn(page: Page, email: string) {
  rmSync(mail(email), { force: true }); await page.goto("/sign-in"); await page.getByLabel("Email address").fill(email); await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("Look in your inbox")).toBeVisible(); await expect.poll(() => existsSync(mail(email))).toBe(true);
  await page.goto(readFileSync(mail(email), "utf8").match(/https?:\/\/\S+/)![0]); await expect(page).toHaveURL(/\/me$/);
}
const opened: BrowserContext[] = [];
/** Closes every visitor after each test. Cities left open keep drawing, and in time the graphics chip stops answering. */
export const test = base.extend<{ closing: void }>({ closing: [async ({ browserName: _ }, use) => { await use(); await Promise.all(opened.splice(0).map((c) => c.close())); }, { auto: true }] });
/** A visitor with the still pictures, or with the drawn city when a tier is given. */
export async function visitor(browser: Browser, o: { who?: "writer" | "admin"; tier?: string; lang?: "bn" } & Parameters<Browser["newContext"]>[0] = {}): Promise<{ context: BrowserContext; page: Page; errors: string[] }> {
  const { who, tier = "still", lang, ...rest } = o, context = await browser.newContext({ ...rest, ...(who ? { storageState: state(who) } : {}) });
  opened.push(context); await context.addInitScript((t) => localStorage.setItem("kad:tier", t), tier);
  if (lang) await context.addCookies([{ name: "lang", value: lang, url: process.env.BASE_URL ?? "http://localhost:3417" }]);
  const page = await context.newPage(), errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (/Content Security Policy|hydrat/i.test(m.text())) errors.push(m.text()); });
  return { context, page, errors };
}
