import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Contract tests for the Worker in the real workerd runtime.
export default defineConfig({
  plugins: [cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc" } })],
  test: {
    include: ["worker/**/*.worker.test.ts"],
    passWithNoTests: true,
  },
});
