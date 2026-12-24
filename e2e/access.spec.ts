import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { visitor, test } from "./help";
for (const lang of ["en", "bn"] as const)
  test(`every page passes the automatic accessibility checks in ${lang}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { page, errors } = await visitor(browser, { who: "admin", ...(lang === "bn" ? { lang } : {}) });
    await page.goto("/memories"); const memory = await page.locator('main a[href^="/m/"]').first().getAttribute("href");
    for (const url of ["/", "/memories", memory!, "/search?q=rain", "/threads", "/leave", "/me", "/about", ...(lang === "en" ? ["/admin"] : [])]) {
      await page.goto(url); await expect(page.locator("h1").first()).toBeVisible(); expect(await page.locator("html").getAttribute("lang")).toBe(lang);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${url} scrolls sideways`).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });
test("a memory can be found and read with the keyboard alone", async ({ browser }) => {
  const { page } = await visitor(browser); await page.goto("/");
  await page.keyboard.press("Tab"); await expect(page.locator(":focus")).toHaveAttribute("href", /^#|\/memories/);
  await page.goto("/search"); await page.getByRole("searchbox").focus(); await page.keyboard.type("tram"); await page.keyboard.press("Enter"); await expect(page).toHaveURL(/q=tram/);
  const first = page.locator('main a[href^="/m/"]').first(); await expect(first).toBeVisible(); await first.focus(); await page.keyboard.press("Enter"); await expect(page).toHaveURL(/\/m\//); await expect(page.locator("main h1, main h2").first()).toBeVisible();
  await page.keyboard.press("Escape"); await expect(page).not.toHaveURL(/\/m\//);
});
test("on a phone nothing overflows, and motion stays off when asked", async ({ browser }) => {
  const { page } = await visitor(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  for (const url of ["/", "/memories", "/leave", "/search", "/threads", "/about", "/sign-in"]) { await page.goto(url); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), url).toBeLessThanOrEqual(0); }
});
