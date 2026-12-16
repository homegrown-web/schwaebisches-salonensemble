import { existsSync } from "node:fs";
import { expectNoAxeViolations } from "./support/axe";
import { dist, htmlFiles, toPath } from "./support/built-pages";
import { test } from "./support/test";
import { desktop, mobile } from "./support/viewport";

// The page gate: every built page in every locale, in its initial state.
// States after an interaction are scanned in their section's spec.
// Without a build this file has no tests; a11y-dist.spec.ts then fails.

if (existsSync(dist)) {
  const paths = htmlFiles(dist).map(toPath).sort();

  for (const preset of [mobile, desktop]) {
    test.describe(preset.viewportPreset, () => {
      test.use(preset);

      for (const path of paths) {
        test(
          `${path} has no critical or serious axe violations (AC4)`,
          { tag: "@a11y" },
          async ({ page }) => {
            await page.goto(path);
            await expectNoAxeViolations(page);
          },
        );
      }
    });
  }
}
