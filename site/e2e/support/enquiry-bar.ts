import { expect, type Locator, type Page } from "@playwright/test";

const ATTR = "data-e2e-enquiry-bar";

/**
 * Number of visible links to the enquiry section that sit in a fixed-position
 * box outside the header: the mobile enquiry bar, wherever it is built.
 */
export async function visibleBarLinks(page: Page): Promise<number> {
  return page.locator('a[href="/#anfrage"]').evaluateAll(
    (links) =>
      links.filter((a) => {
        if (a.closest("header") || !a.checkVisibility({ visibilityProperty: true })) return false;
        for (let e: Element | null = a; e; e = e.parentElement) {
          if (getComputedStyle(e).position === "fixed") return true;
        }
        return false;
      }).length,
  );
}

/**
 * Marks the fixed bar (the fixed-position ancestor of the link) and its link
 * while visible. Returns both, or null if there is no visible bar.
 */
export async function markBar(page: Page): Promise<{ bar: Locator; link: Locator } | null> {
  const found = await page.locator('a[href="/#anfrage"]').evaluateAll((links, attr) => {
    for (const a of links) {
      if (a.closest("header") || !a.checkVisibility({ visibilityProperty: true })) continue;
      for (let e: Element | null = a; e; e = e.parentElement) {
        if (getComputedStyle(e).position === "fixed") {
          e.setAttribute(attr, "");
          a.setAttribute(attr + "-link", "");
          return true;
        }
      }
    }
    return false;
  }, ATTR);
  return found ? { bar: page.locator(`[${ATTR}]`), link: page.locator(`[${ATTR}-link]`) } : null;
}

/** The hero's primary action, whose position decides when the bar shows (#84). */
export const heroAction = (page: Page) => page.locator("#top [data-hero-action]");

export const scrollToY = (page: Page, y: number) =>
  page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);

/**
 * Scrolls until the hero's action has just left the viewport (a small margin
 * past its bottom edge) and checks that neither the enquiry section nor the
 * footer is in view. Returns the scroll position reached.
 */
export const scrollPastHeroAction = async (page: Page): Promise<number> => {
  const action = heroAction(page);
  await expect(action).toHaveCount(1);
  const y = await action.evaluate((el) => {
    const bottom = el.getBoundingClientRect().bottom + window.scrollY;
    return Math.ceil(bottom) + 24;
  });
  await scrollToY(page, y);
  await expect(action).not.toBeInViewport();
  await expect(page.getByRole("contentinfo")).not.toBeInViewport();
  const section = page.locator("#anfrage");
  if ((await section.count()) > 0) await expect(section).not.toBeInViewport();
  return y;
};
