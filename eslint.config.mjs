import next from "@next/eslint-plugin-next";
import hooks from "eslint-plugin-react-hooks";
import ts from "typescript-eslint";
export default ts.config(
  { ignores: ["**/node_modules/**", "**/.next/**", "**/.wrangler/**", "**/dist/**", "**/next-env.d.ts", "docs/**"] },
  ...ts.configs.recommended,
  { files: ["apps/web/**/*.{ts,tsx}", "packages/scene/**/*.tsx"], plugins: { "@next/next": next, "react-hooks": hooks }, settings: { next: { rootDir: "apps/web" } }, rules: { ...next.configs.recommended.rules, "react-hooks/rules-of-hooks": "error", "react-hooks/exhaustive-deps": "warn" } },
  { rules: { "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }] } },
);
