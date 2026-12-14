import { defineConfig, devices, type Project } from "@playwright/test";

// Conventions: docs/reference.md, "Playwright and CI conventions".
const CI = Boolean(process.env["CI"]);
const WEBKIT = CI || process.env["PW_WEBKIT"] === "1";
const PORT = 4321;
const LOCAL_URL = `http://localhost:${PORT}`;
const BASE_URL = process.env["BASE_URL"];

// Cloud sandboxes ship one Chromium build; point Playwright at it if given.
const executablePath = process.env["PW_CHROMIUM_PATH"];
const chromium = executablePath ? { launchOptions: { executablePath } } : {};

const mobile = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const desktop = { viewport: { width: 1280, height: 800 } };

// Specs against a deployed site live in e2e/deployed and e2e/smoke.
const remoteSpecs = /\/(deployed|smoke)\//;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : undefined,
  reporter: CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: LOCAL_URL,
    trace: "on-first-retry",
    serviceWorkers: "block",
  },
  // With BASE_URL the run targets a deployed site and only the remote
  // projects exist; without it only the local ones (issue #20).
  projects: BASE_URL ? remoteProjects() : localProjects(),
  // Local projects need the built site. In CI `dist` comes from the build job.
  webServer: BASE_URL
    ? undefined
    : {
        command: CI
          ? "pnpm preview --port 4321 --ignore-lock"
          : "pnpm build && pnpm preview --port 4321 --ignore-lock",
        url: LOCAL_URL,
        reuseExistingServer: !CI,
        timeout: 120_000,
      },
});

function localProjects(): Project[] {
  return [
    {
      name: "mobile",
      testIgnore: remoteSpecs,
      use: { ...devices["Desktop Chrome"], ...mobile, ...chromium },
    },
    {
      name: "desktop",
      testIgnore: remoteSpecs,
      use: { ...devices["Desktop Chrome"], ...desktop, ...chromium },
    },
    ...(WEBKIT
      ? [
          {
            name: "mobile-webkit",
            testIgnore: remoteSpecs,
            use: { ...devices["iPhone 15"] },
          },
          {
            name: "desktop-webkit",
            testIgnore: remoteSpecs,
            use: { ...devices["Desktop Safari"], ...desktop },
          },
        ]
      : []),
  ];
}

function remoteProjects(): Project[] {
  return [
    {
      // Protected dev site behind Cloudflare Access (service token).
      name: "deployed",
      // The dev site must also pass the read-only production smoke checks.
      testMatch: /\/(deployed|smoke)\/.*\.spec\.ts$/,
      use: {
        ...devices["Desktop Chrome"],
        ...chromium,
        baseURL: BASE_URL,
        // Traces would record the Access secret from the headers below.
        trace: "off",
        extraHTTPHeaders: {
          "CF-Access-Client-Id": process.env["CF_ACCESS_CLIENT_ID"] ?? "",
          "CF-Access-Client-Secret": process.env["CF_ACCESS_CLIENT_SECRET"] ?? "",
        },
      },
    },
    {
      // Read-only checks against production; never submits forms.
      name: "smoke",
      testMatch: /\/smoke\/.*\.spec\.ts$/,
      use: { ...devices["Desktop Chrome"], ...chromium, baseURL: BASE_URL },
    },
  ];
}
