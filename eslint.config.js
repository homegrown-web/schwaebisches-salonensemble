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
    // Tests may assert that a value exists with `!` after checking it.
    files: ["**/*.test.ts", "**/*.spec.ts"],
    rules: {
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },
);
