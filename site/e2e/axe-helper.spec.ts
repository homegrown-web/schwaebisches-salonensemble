import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";
import { expectNoAxeViolations } from "./support/axe";

// Self-tests of the shared axe helper (issue #83). The first test calls the
// helper without @a11y on purpose; axe-source.spec.ts exempts this file.
// Titles must not contain the tag itself: Playwright treats "@…" in a title
// as a tag.

for (const preset of [mobile, desktop]) {
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test("the axe helper refuses to run in a test without the a11y tag (AC5)", async ({ page }) => {
      await expect(expectNoAxeViolations(page)).rejects.toThrow(/@a11y/);
    });

    test(
      "the axe helper fails with the page path and the blocking findings (AC3, AC4)",
      { tag: "@a11y" },
      async ({ page }) => {
        const url = "/__axe-helper-fixture/?state=1#part";
        await page.route(
          (u) => u.pathname === "/__axe-helper-fixture/",
          (route) =>
            route.fulfill({
              contentType: "text/html",
              body: '<!doctype html><html lang="de"><head><title>x</title></head><body><main><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></main></body></html>',
            }),
        );
        await page.goto(url);
        const error = await expectNoAxeViolations(page).then(
          () => null,
          (e: unknown) => e,
        );
        expect(error, "the helper must fail on a critical finding").toBeInstanceOf(Error);
        const message = (error as Error).message;
        expect(message).toContain("/__axe-helper-fixture/");
        expect(message).not.toContain("state=1");
        expect(message).toContain("image-alt");
      },
    );
  });
}
