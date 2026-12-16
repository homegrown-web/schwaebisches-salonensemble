import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";

// Self-tests of the viewport presets and the guard fixture (issue #97,
// ADR 0009).

const deviceWidthPage =
  '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>x</title></head><body></body></html>';

test.describe("mobile preset", () => {
  test.use(mobile);

  test("mobile renders the page 390 px wide with touch on (AC1, AC2)", async ({ page }) => {
    await page.goto("data:text/html," + encodeURIComponent(deviceWidthPage));
    expect(await page.evaluate(() => window.innerWidth)).toBe(390);
    expect(await page.evaluate(() => "ontouchstart" in window)).toBe(true);
  });
});

test.describe("desktop preset", () => {
  test.use(desktop);

  test("desktop renders the page 1280 px wide (AC1, AC2)", async ({ page }) => {
    await page.setContent(deviceWidthPage);
    expect(await page.evaluate(() => window.innerWidth)).toBe(1280);
  });
});

type JsonResult = { status: string; error?: { message?: string } };
type JsonSpec = { title: string; tests: { results: JsonResult[] }[] };
type JsonSuite = { specs?: JsonSpec[]; suites?: JsonSuite[] };

function specsOf(suite: JsonSuite): JsonSpec[] {
  return [...(suite.specs ?? []), ...(suite.suites ?? []).flatMap(specsOf)];
}

test(
  "a test that uses page or context without a preset fails before its body, naming mobile and desktop (AC2)",
  { tag: "@structure" },
  () => {
    // Runs fixtures/viewport-guard/unset-preset.case.ts in its own
    // Playwright run, because the failure under test is a test's own failure.
    const config = fileURLToPath(
      new URL("./fixtures/viewport-guard/playwright.config.ts", import.meta.url),
    );
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !key.startsWith("TEST_")),
    );
    const run = spawnSync("pnpm", ["exec", "playwright", "test", "--config", config], {
      cwd: fileURLToPath(new URL("..", import.meta.url)),
      env,
      encoding: "utf8",
      timeout: 60_000,
    });
    const report = JSON.parse(run.stdout) as { suites: JsonSuite[] };
    const specs = report.suites.flatMap(specsOf);
    expect(specs.map((s) => s.title).sort()).toEqual([
      "uses context without a preset",
      "uses page without a preset",
    ]);
    for (const spec of specs) {
      const results = spec.tests.flatMap((t) => t.results);
      expect(results.length, spec.title).toBeGreaterThan(0);
      for (const result of results) {
        expect(result.status, spec.title).toBe("failed");
        const message = result.error?.message ?? "";
        expect(message, spec.title).toContain("mobile");
        expect(message, spec.title).toContain("desktop");
        expect(message, `${spec.title}: the body must not run`).not.toContain("BODY RAN");
      }
    }
  },
);
