import path from "node:path";
import { defineConfig } from "vitest/config";
const src = path.resolve(import.meta.dirname, "apps/web/src").replaceAll("\\", "/");
export default defineConfig({
  resolve: { alias: [{ find: /^@\//, replacement: `${src}/` }, { find: "server-only", replacement: `${src}/lib/empty.ts` }] },
  test: { include: ["packages/**/*.test.ts", "apps/**/*.test.ts"], maxWorkers: 2 },
});
