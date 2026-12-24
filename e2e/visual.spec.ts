import { expect } from "@playwright/test";
import { visitor, test } from "./help";
/** The camera, the clock and every random number are fixed, so any difference comes from a change in the code. */
test.describe("the look of the city", () => {
  // CI draws in software, which gives different pixels. These run on a computer with graphics.
  test.skip(!!process.env.CI, "needs a graphics card");
  for (const [stop, district] of [["ghat", "howrah"], ["tram", "college-street"], ["pandal", "kumartuli"]] as const)
    test(stop, async ({ browser }) => {
      const { page } = await visitor(browser, { tier: "medium", viewport: { width: 960, height: 600 } });
      await page.goto("/?freeze=12"); await expect(page.locator("body")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      await page.locator(`#${stop}`).evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
      // The district is built in the background: a picture taken before that shows only sky.
      await expect(page.locator("canvas")).toHaveAttribute("data-built", new RegExp(district), { timeout: 30_000 });
      await page.addStyleTag({ content: "main,main *,header,[role=group]{visibility:hidden!important}" });
      await expect(page).toHaveScreenshot(`${stop}.png`, { maxDiffPixelRatio: 0.02, threshold: 0.2, timeout: 20_000 });
    });
});
