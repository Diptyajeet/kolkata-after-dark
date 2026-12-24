import { test } from "@playwright/test";
import { signIn, state } from "./help";
for (const [who, email] of [["writer", "writer@kolkata.test"], ["admin", "admin@kolkata.test"]] as const)
  test(`sign in as ${who} by email link`, async ({ page }) => { await signIn(page, email); await page.context().storageState({ path: state(who) }); });
