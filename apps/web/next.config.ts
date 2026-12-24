import type { NextConfig } from "next";
const config: NextConfig = {
  transpilePackages: ["@kad/scene", "@kad/shared"],
  serverExternalPackages: ["@electric-sql/pglite", "@electric-sql/pglite-pgvector", "pg", "sharp"],
  poweredByHeader: false,
  agentRules: false,
};
export default config;
