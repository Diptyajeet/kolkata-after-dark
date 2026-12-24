import { defineConfig } from "@playwright/test";
import path from "node:path";
/** Uses its own ports and data, so it never touches the city you see at localhost:3000. BASE_URL tests a server that is already running. */
const base = process.env.BASE_URL ?? "http://localhost:3417", data = path.resolve("apps/web/.data/e2e");
export default defineConfig({
  testDir: "e2e", outputDir: "test-results", workers: process.env.CI ? 1 : 2, retries: 0, forbidOnly: !!process.env.CI, timeout: 60_000, expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: base, channel: process.env.CI ? undefined : "chrome", trace: "retain-on-failure", launchOptions: { args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] } },
  projects: [{ name: "setup", testMatch: "setup.ts" }, { name: "app", testMatch: "*.spec.ts", dependencies: ["setup"] }],
  ...(process.env.BASE_URL ? {} : { webServer: { command: "node scripts/e2e-server.mjs", url: `${base}/api/city/howrah`, timeout: 120_000, reuseExistingServer: false, env: { PORT: "3417", EDGE_PORT: "8817", KAD_DATA_DIR: path.join(data, "pg"), KAD_EDGE_DIR: path.join(data, "edge") } } }),
});
