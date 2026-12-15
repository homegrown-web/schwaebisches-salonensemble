import { expect, test, type Page } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { markBar, visibleBarLinks } from "./support/enquiry-bar";

// Axe scan of the mobile enquiry bar once shown (issue #90). The bar is hidden
// at load (#84), so the page gate (a11y.spec.ts) never sees it; this spec
// scans the state after the hero's action has scrolled out.

const MOBILE = { width: 390, height: 844 };

/**
 * Scrolls until the hero's action has just left the viewport, with neither
 * the enquiry section nor the footer in view.
 */
async function scrollPastHeroAction(page: Page): Promise<void> {
  const action = page.locator("#top [data-hero-action]");
  await expect(action).toHaveCount(1);
  const y = await action.evaluate(
    (el) => Math.ceil(el.getBoundingClientRect().bottom + window.scrollY) + 24,
  );
  await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
  await expect(action).not.toBeInViewport();
  await expect(page.getByRole("contentinfo")).not.toBeInViewport();
  const section = page.locator("#anfrage");
  if ((await section.count()) > 0) await expect(section).not.toBeInViewport();
}

test.describe("enquiry bar at 390 px with JavaScript, once shown", () => {
  test.use({ viewport: MOBILE });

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
