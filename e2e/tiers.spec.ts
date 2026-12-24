import { expect } from "@playwright/test";
import { visitor, test } from "./help";
/** The main journey, on every level of graphics. CI draws in software, so it takes the two light ones. */
for (const tier of process.env.CI ? ["still", "low"] : ["still", "low", "medium", "high"])
  test(`walk, open a memory and come back, at ${tier}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { page, errors } = await visitor(browser, { tier }); await page.goto("/");
    const body = page.locator("body"); await expect(body).toHaveAttribute("data-ready", "1", { timeout: 60_000 }); await expect(body).toHaveAttribute("data-tier", tier);
    await page.locator("#tram").evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    const link = page.locator('#tram a[href^="/m/"]').first(), title = (await link.innerText()).trim(); await link.click();
    await expect(page).toHaveURL(/\/m\//); await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await page.goBack(); await expect(page).not.toHaveURL(/\/m\//); await expect(page.locator("#tram")).toBeInViewport(); expect(errors).toEqual([]);
  });
test("with reduced motion the drawn city holds still", async ({ browser }) => {
  const { page } = await visitor(browser, { tier: "low", reducedMotion: "reduce" });
  await page.goto("/"); await expect(page.locator("body")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  // Two pictures a second apart are the same: no rain, no water, no boats.
  const canvas = page.locator("canvas");
  const a = await canvas.screenshot(); await page.waitForFunction((t) => performance.now() > t, (await page.evaluate(() => performance.now())) + 1000); expect((await canvas.screenshot()).equals(a)).toBe(true);
});
test("when the connection drops, the words already open can still be read", async ({ browser }) => {
  const { page, context, errors } = await visitor(browser); await page.goto("/m/sample-string-6"); const h = page.getByRole("heading").first(), title = await h.innerText();
  await context.setOffline(true); await expect(page.locator("body")).not.toHaveAttribute("data-live", /./); await expect(h).toHaveText(title); await context.setOffline(false); expect(errors).toEqual([]);
});
test("a connection that never finishes closing is let go, and a new one is made", async ({ browser }) => {
  const { page, context } = await visitor(browser);
  // Closing needs an answer from the server. With the network gone, the browser may never report the end.
  await page.addInitScript(() => { WebSocket.prototype.close = () => {}; });
  await page.goto("/m/sample-string-6"); const body = page.locator("body"); await expect(body).toHaveAttribute("data-live", "howrah");
  await context.setOffline(true); await expect(body).not.toHaveAttribute("data-live", /./); await context.setOffline(false); await expect(body).toHaveAttribute("data-live", "howrah");
});
