import { expect } from "@playwright/test";
import { createRequire } from "node:module";
import { visitor, test } from "./help";
const sharp = createRequire(`${process.cwd()}/apps/web/package.json`)("sharp") as typeof import("../apps/web/node_modules/sharp");

test("a memory goes from one person, past a moderator, to everyone's screen", async ({ browser }) => {
  test.setTimeout(120_000);
  const title = `Rain on the ferry ${Date.now()}`, writer = await visitor(browser, { who: "writer" }), admin = await visitor(browser, { who: "admin" }), other = await visitor(browser);
  await other.page.goto("/"); await expect(other.page.locator("body")).toHaveAttribute("data-live", "howrah");

  const p = writer.page; await p.goto("/leave");
  await p.getByRole("button", { name: "Continue" }).click(); await expect(p.getByRole("alert").filter({ hasText: "No place" })).toBeVisible();
  await p.getByLabel("Place in the city").selectOption({ index: 1 }); await expect(p.getByText(/^Chosen:/)).toBeVisible(); await p.getByRole("button", { name: "Continue" }).click();
  await p.getByLabel("Title").fill(title); await p.getByLabel("Your memory").fill("We shared one umbrella and both got wet."); await p.getByLabel("What do you call this place?").fill("The jetty");
  // The draft is still here after a reload.
  await p.reload(); await expect(p.getByLabel("Title")).toHaveValue(title); await p.getByRole("button", { name: "Continue" }).click();
  const photo = await sharp({ create: { width: 900, height: 600, channels: 3, background: "#40607a" } }).jpeg().toBuffer();
  await p.locator("input[type=file]").setInputFiles({ name: "ferry.jpg", mimeType: "image/jpeg", buffer: photo }); await expect(p.getByRole("button", { name: "Remove it" })).toBeVisible(); await p.getByRole("button", { name: "Continue" }).click();
  await p.getByRole("button", { name: "Release the lantern" }).click(); await expect(p.getByText("Please fill this in.")).toHaveCount(2);
  await p.getByLabel(/mine to share/).check(); await p.getByLabel(/has agreed/).check(); await p.getByRole("button", { name: "Release the lantern" }).click();
  await expect(p.getByRole("heading", { name: "It is on its way up" })).toBeVisible();
  await expect.poll(async () => { await p.goto("/me"); return p.getByRole("listitem").filter({ hasText: title }).locator("[data-status]").getAttribute("data-status"); }, { timeout: 40_000 }).toBe("checking");
  await expect(p.getByRole("img", { name: `Photo for “${title}”` }).or(p.getByRole("listitem").filter({ hasText: title }).getByRole("img"))).toBeVisible();

  await admin.page.goto("/admin"); const item = admin.page.locator("[data-queue]").filter({ hasText: title }), id = (await item.getAttribute("data-queue"))!;
  expect((await other.context.request.get(`/m/${id}`)).status()).toBe(404);
  await item.getByRole("button", { name: "Approve and light it" }).click();
  await expect(other.page.getByText(`A new lantern has been lit: ${title}`)).toBeAttached();
  await other.page.goto(`/m/${id}`); await expect(other.page.getByRole("heading", { name: title })).toBeVisible();
  const img = other.page.getByRole("main").getByRole("img").first(); await expect.poll(async () => { await other.page.reload(); return img.evaluate((i: HTMLImageElement) => i.complete ? i.naturalWidth : i.decode().then(() => i.naturalWidth, () => 0)); }).toBeGreaterThan(0);

  await other.page.getByRole("button", { name: "Report" }).click(); await other.page.getByLabel("It is hurtful").check(); await other.page.getByRole("button", { name: "Send" }).click(); await expect(other.page.getByText("A person will look at it.")).toBeVisible();
  await admin.page.reload(); await expect(admin.page.locator("[data-report]").filter({ hasText: title })).toBeVisible();

  await p.goto("/me"); await p.getByRole("listitem").filter({ hasText: title }).getByRole("button", { name: "Hide" }).click(); await expect(p.getByRole("listitem").filter({ hasText: title }).getByText("Hidden")).toBeVisible();
  expect((await other.context.request.get(`/m/${id}`)).status()).toBe(404);
  await p.getByRole("listitem").filter({ hasText: title }).getByRole("button", { name: "Delete" }).click(); await p.getByRole("dialog").getByRole("button", { name: "Delete" }).click(); await expect(p.getByRole("listitem").filter({ hasText: title })).toHaveCount(0);
  expect([...writer.errors, ...admin.errors, ...other.errors]).toEqual([]);
});

test("doors stay shut without permission", async ({ browser, baseURL }) => {
  const none = await visitor(browser), writer = await visitor(browser, { who: "writer" }), headers = { origin: baseURL! };
  expect((await none.context.request.get("/admin")).status()).toBe(404); expect((await writer.context.request.get("/admin")).status()).toBe(404);
  expect((await none.context.request.get("/api/me")).status()).toBe(401);
  expect((await none.context.request.post("/api/memories", { headers, data: {} })).status()).toBe(401);
  expect((await writer.context.request.post("/api/memories", { headers: { origin: "https://elsewhere.test" }, data: {} })).status()).toBe(404);
  expect((await writer.context.request.post("/api/memories", { headers, data: { title: "x" } })).status()).toBe(400);
  for (const r of ["memories", "people", "reports"]) expect((await writer.context.request.post(`/api/admin/${r}/x`, { headers, data: { action: "approve", blocked: true } })).ok()).toBe(false);
  expect((await none.context.request.post("/api/internal/step", { data: { memoryId: "x", step: "queue" } })).status()).toBe(404);
});
