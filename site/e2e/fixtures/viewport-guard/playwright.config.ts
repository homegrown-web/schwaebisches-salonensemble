import { defineConfig } from "@playwright/test";

// Runs unset-preset.case.ts on its own, for viewport-guard.spec.ts (issue
// #97). No web server: the cases never open a URL.
const executablePath = process.env["PW_CHROMIUM_PATH"];

export default defineConfig({
  testDir: ".",
  testMatch: "*.case.ts",
  retries: 0,
  workers: 1,
  reporter: [["json"]],
  projects: [
    {
      name: "chromium",
      use: executablePath ? { launchOptions: { executablePath } } : {},
    },
  ],
});
