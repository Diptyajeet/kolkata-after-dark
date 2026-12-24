import type { NextConfig } from "next";
const config: NextConfig = {
  transpilePackages: ["@kad/scene", "@kad/shared"],
  serverExternalPackages: ["@electric-sql/pglite", "@electric-sql/pglite-pgvector", "pg", "sharp"],
  poweredByHeader: false,
  agentRules: false,
  outputFileTracingIncludes: { "/**": ["./src/server/db/migrations/*", "./assets/*", "./public/stills/*-wide.webp"] },
  async headers() {
    const all = [["x-content-type-options", "nosniff"], ["referrer-policy", "strict-origin-when-cross-origin"], ["permissions-policy", "camera=(), geolocation=(), microphone=(self)"], ["strict-transport-security", "max-age=63072000; includeSubDomains"]] as const;
    return [{ source: "/(.*)", headers: all.map(([key, value]) => ({ key, value })) }];
  },
};
export default config;
