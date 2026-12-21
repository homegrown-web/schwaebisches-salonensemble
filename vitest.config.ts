import { defineConfig } from "vitest/config";

// Unit tests in Node. Worker contract tests (*.worker.test.ts) run in workerd
// via `pnpm test:worker`; Playwright specs live in site/e2e.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "core",
          root: "packages/core",
          include: ["src/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "site",
          root: "site",
          include: ["src/**/*.test.ts", "worker/**/*.test.ts", "tests/**/*.test.ts", "*.test.ts"],
          exclude: ["**/*.worker.test.ts"],
          // Builds site/dist when missing: tests/design-sync.test.ts reads it.
          globalSetup: ["tests/build-once.ts"],
        },
      },
      {
        test: {
          name: "scripts",
          root: "scripts",
          include: ["**/*.test.ts"],
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["packages/core/src/**", "site/worker/**", "site/src/**/*.ts", "scripts/**/*.mjs"],
      exclude: ["**/*.test.ts", "**/*.d.ts"],
      reporter: ["text-summary", "cobertura"],
      reportsDirectory: "coverage",
    },
  },
});
