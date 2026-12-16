import astro from "eslint-plugin-astro";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  {
    ignores: [
      "**/dist/**",
      "**/.astro/**",
      "**/.wrangler/**",
      // Worktrees of Claude Code agents hold full copies of the repo (#103).
      ".claude/worktrees/**",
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
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
  {
    // ADR 0009: browser specs take `test` from e2e/support/test.ts, whose
    // guard fails a test without a viewport preset. Files specs open no page.
    files: ["site/e2e/**/*.spec.ts"],
    ignores: [
      "site/e2e/**/*-dist.spec.ts",
      "site/e2e/**/*-source.spec.ts",
      "site/e2e/deployed/**",
      "site/e2e/smoke/**",
      "site/e2e/fixtures/**",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@playwright/test",
              importNames: ["test"],
              message: "Import test from e2e/support/test.ts (ADR 0009).",
            },
          ],
        },
      ],
    },
  },
  {
    // Tests may assert that a value exists with `!` after checking it.
    files: ["**/*.test.ts", "**/*.spec.ts"],
    rules: {
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },
);
