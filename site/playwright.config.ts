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

// ADR 0009, rolled out in #97–#101. Files specs read built or source files
// and open no page: they run once, in `chromium`.
const filesSpecs = /(-dist|-source)\.spec\.ts$|\/axe-source\.spec\.ts$/;

/**
 * Specs moved to ADR 0009 (presets from e2e/support/viewport.ts, `test`
 * from e2e/support/test.ts), relative to e2e/. They run in the engine
 * projects `chromium` and `webkit`; every other spec stays in the four width
 * projects until its refactor issue moves it here. #101 removes this list
 * together with the width projects.
 */
export const movedSpecs: readonly string[] = [
  "viewport-guard.spec.ts",
  "header.spec.ts",
  "footer.spec.ts",
  "not-found.spec.ts",
  "enquiry-bar.spec.ts",
  "enquiry-bar-states.spec.ts",
  "home.spec.ts",
  "hero.spec.ts",
  "fact-band.spec.ts",
  "occasions.spec.ts",
  "quotes.spec.ts",
  "ensemble.spec.ts",
  "listen.spec.ts",
  "listen-programmes.spec.ts",
  "references.spec.ts",
  "frame.spec.ts",
  "enquiry-form.spec.ts",
  "enquiry-form-states.spec.ts",
  "axe-helper.spec.ts",
  "a11y.spec.ts",
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const moved = new RegExp(`/e2e/(${movedSpecs.map(escape).join("|") || "(?!)"})$`);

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
  // Width projects: today's setup for the specs not yet moved (ADR 0009).
  const legacy = [remoteSpecs, filesSpecs, moved];
  return [
    {
      // Engine project: Files specs and moved specs; the specs set the width.
      name: "chromium",
      testMatch: [filesSpecs, moved],
      testIgnore: remoteSpecs,
      use: { ...devices["Desktop Chrome"], viewport: undefined, ...chromium },
    },
    ...(WEBKIT
      ? [
          {
            // Engine project: moved specs only; structure checks run once, in chromium.
            name: "webkit",
            testMatch: moved,
            testIgnore: [remoteSpecs, filesSpecs],
            grepInvert: /@structure/,
            use: { ...devices["Desktop Safari"], viewport: undefined },
          },
        ]
      : []),
    {
      name: "mobile",
      testIgnore: legacy,
      use: { ...devices["Desktop Chrome"], ...mobile, ...chromium },
    },
    {
      name: "desktop",
      testIgnore: legacy,
      use: { ...devices["Desktop Chrome"], ...desktop, ...chromium },
    },
    ...(WEBKIT
      ? [
          {
            name: "mobile-webkit",
            testIgnore: legacy,
            use: { ...devices["iPhone 15"] },
          },
          {
            name: "desktop-webkit",
            testIgnore: legacy,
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
