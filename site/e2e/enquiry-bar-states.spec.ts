import { expectNoAxeViolations } from "./support/axe";
import { markBar, scrollPastHeroAction, visibleBarLinks } from "./support/enquiry-bar";
import { expect, test } from "./support/test";
import { mobile } from "./support/viewport";

// Axe scan of the mobile enquiry bar once shown (issue #90). The bar is hidden
// at load (#84), so the page gate (a11y.spec.ts) never sees it; this spec
// scans the state after the hero's action has scrolled out.

// Rendering (ADR 0009): the bar exists at the mobile preset only.
test.describe("enquiry bar at 390 px (mobile) with JavaScript, once shown", () => {
  test.use(mobile);

  test(
    "has no critical or serious axe violations once the hero's action has scrolled out (#90 AC1, AC2)",
    { tag: "@a11y" },
    async ({ page }) => {
      await page.goto("/");
      await scrollPastHeroAction(page);
      await expect.poll(async () => (await visibleBarLinks(page)) > 0).toBe(true);
      const found = await markBar(page);
      expect(found).not.toBeNull();
      await expect(found!.link).toBeVisible();

      await expectNoAxeViolations(page);
    },
  );
});
