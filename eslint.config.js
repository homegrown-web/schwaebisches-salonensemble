import astro from "eslint-plugin-astro";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  {
    ignores: [
      "**/dist/**",
      "**/.astro/**",
      "**/.wrangler/**",
      "coverage/**",
      "reports/**",
      ".stryker-tmp/**",
      "**/playwright-report/**",
      "**/test-results/**",
      "design/**",
      "site/worker-configuration.d.ts",
    ],
  },
  tseslint.configs.strict,
  astro.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
);
