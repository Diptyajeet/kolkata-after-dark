import { expect, test } from "@playwright/test";
import { visitor } from "./help";
test("the drawn city opens a memory, and Back returns to the same place on the walk", async ({ browser }) => {
  test.setTimeout(120_000);
  const { page, errors } = await visitor(browser, { tier: "low" }); await page.goto("/"); await expect(page.locator("body")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await page.locator("section[id]").nth(3).evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); const y = await page.evaluate(() => scrollY); expect(y).toBeGreaterThan(200);
  const canvas = page.locator("canvas"), box = (await canvas.boundingBox())!;
  // Look for a lantern the way a person does: move until the pointer changes.
  let hit: [number, number] | null = null;
  for (let j = 2; j < 9 && !hit; j++) for (let i = 1; i < 24 && !hit; i++) { const x = box.x + (box.width * i) / 24, yy = box.y + (box.height * j) / 11; await page.mouse.move(x, yy); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); if (await canvas.evaluate((c) => c.style.cursor === "pointer")) hit = [x, yy]; }
  expect(hit).not.toBeNull(); await page.mouse.click(...hit!); await expect(page).toHaveURL(/\/m\//); await expect(page.locator("body")).toHaveAttribute("data-camera", "visiting", { timeout: 20_000 });
  await page.goBack(); await expect(page.locator("body")).toHaveAttribute("data-camera", "path", { timeout: 20_000 }); await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y - 40);
  expect(errors).toEqual([]);
});
test("two visitors see each other arrive", async ({ browser }) => {
  const a = await visitor(browser), b = await visitor(browser); await a.page.goto("/"); await expect(a.page.locator("body")).toHaveAttribute("data-live", "howrah"); await b.page.goto("/");
  await expect.poll(async () => Number(await a.page.locator("[data-visitors]").getAttribute("data-visitors"))).toBeGreaterThanOrEqual(2);
});
test("a break in the connection heals by itself", async ({ browser }) => {
  const { page, context } = await visitor(browser); await page.goto("/"); await expect(page.locator("body")).toHaveAttribute("data-live", "howrah");
  await context.setOffline(true); await expect(page.locator("body")).not.toHaveAttribute("data-live", "howrah"); await context.setOffline(false); await expect(page.locator("body")).toHaveAttribute("data-live", "howrah");
});
