import { expect, test, type Page } from "@playwright/test";
import { markBar, visibleBarLinks } from "./support/enquiry-bar";

// Enquiry bar: #57 (bar on narrow screens), changed by #84 (bar only once the
// hero's action has left the viewport).

const MOBILE = { width: 390, height: 844 };

const heroAction = (page: Page) => page.locator("#top [data-hero-action]");

const barOf = async (page: Page) => {
  await expect.poll(async () => (await visibleBarLinks(page)) > 0).toBe(true);
  const found = await markBar(page);
  expect(found).not.toBeNull();
  return found!;
};

/** Lets the page run a few frames, so observers can react to the last change. */
const settle = (page: Page) =>
  page.evaluate(async () => {
    for (let i = 0; i < 5; i++) await new Promise<void>((r) => requestAnimationFrame(() => r()));
  });

const scrollToY = (page: Page, y: number) =>
  page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);

/**
 * Scrolls until the hero's action has just left the viewport (a small margin
 * past its bottom edge) and checks that neither the enquiry section nor the
 * footer is in view. Returns the scroll position reached.
 */
const scrollPastHeroAction = async (page: Page): Promise<number> => {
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

const canFocus = (link: ReturnType<Page["locator"]>) =>
  link.evaluate((el) => {
    (el as HTMLElement).focus();
    return document.activeElement === el;
  });

test.describe("enquiry bar at 390 px with JavaScript", () => {
  test.use({ viewport: MOBILE });

  test("is hidden and unfocusable while the hero's action is in the viewport (#84 AC1)", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(heroAction(page)).toBeInViewport();
    await settle(page);
    expect(await visibleBarLinks(page)).toBe(0);

    // Find the bar where it is shown, then return to the hero's action.
    await scrollPastHeroAction(page);
    const { link } = await barOf(page);

    await scrollToY(page, 0);
    await expect(heroAction(page)).toBeInViewport();
    await expect(link).toBeHidden();
    expect(await canFocus(link)).toBe(false);

    // Still hidden with the action at the very top edge, but in view.
    await heroAction(page).evaluate((el) => el.scrollIntoView({ block: "start" }));
    await expect(heroAction(page)).toBeInViewport();
    await settle(page);
    await expect(link).toBeHidden();
    expect(await canFocus(link)).toBe(false);
  });

  test("appears fixed at the bottom once the hero's action has scrolled out, hides again back up (#84 AC2)", async ({
    page,
  }) => {
    await page.goto("/");
    await scrollPastHeroAction(page);
    const { bar, link } = await barOf(page);

    await expect(link).toHaveAttribute("href", "/#anfrage");
    expect(await bar.evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
    const box = await bar.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height / 2).toBeGreaterThan(MOBILE.height / 2);
    expect(box!.y + box!.height).toBeLessThanOrEqual(MOBILE.height + 1);

    await scrollToY(page, 0);
    await expect(heroAction(page)).toBeInViewport();
    await expect(link).toBeHidden();
  });

  test("is fixed in the lower part of the viewport once the hero's action has scrolled out (#57 AC3, #84 AC2)", async ({
    page,
  }) => {
    await page.goto("/");
    await scrollPastHeroAction(page);
    const { bar } = await barOf(page);
    const box = await bar.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height / 2).toBeGreaterThan(MOBILE.height / 2);
    expect(box!.y + box!.height).toBeLessThanOrEqual(MOBILE.height + 1);
  });

  test("hides, unfocusable, while the footer is in view and returns after scrolling back (#57 AC3, #84 AC3)", async ({
    page,
  }) => {
    await page.goto("/");
    const y = await scrollPastHeroAction(page);
    const { link } = await barOf(page);
    await page.getByRole("contentinfo").evaluate((el) => el.scrollIntoView({ block: "start" }));
    await expect(link).toBeHidden();
    expect(await canFocus(link)).toBe(false);
    await scrollToY(page, y);
    await expect(link).toBeVisible();
  });

  test("hides while the enquiry section is in view, where it exists (#57 AC3, #84 AC3)", async ({
    page,
  }) => {
    await page.goto("/");
    await scrollPastHeroAction(page);
    const { link } = await barOf(page);
    const section = page.locator("#anfrage");
    if ((await section.count()) === 0) return;
    await section.evaluate((el) => el.scrollIntoView({ block: "start" }));
    await expect(link).toBeHidden();
  });

  test("never covers an element focused by keyboard (#57 AC3, #84 AC4)", async ({ page }) => {
    await page.goto("/");
    await scrollPastHeroAction(page);
    await barOf(page);
    // Focus every focusable element directly: the result does not depend on
    // how many Tab presses the page needs.
    const overlaps = await page.evaluate(async () => {
      const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
      const bars = Array.from(document.querySelectorAll("[data-e2e-enquiry-bar]"));
      const bar = bars[0];
      if (!bar) return ["no bar"];
      const selector =
        'a[href], button, input, select, textarea, summary, audio[controls], [tabindex]:not([tabindex="-1"])';
      const found: string[] = [];
      for (const el of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
        if (bar.contains(el) || el.matches(":disabled")) continue;
        el.focus({ preventScroll: true });
        if (document.activeElement !== el) continue;
        el.scrollIntoView({ block: "nearest" });
        // The bar reacts to scrolling through an observer: give it up to
        // 60 frames to hide before judging.
        let covered = true;
        for (let i = 0; i < 60 && covered; i++) {
          await frame();
          if (!bar.checkVisibility({ visibilityProperty: true })) {
            covered = false;
            break;
          }
          const a = el.getBoundingClientRect();
          const b = bar.getBoundingClientRect();
          covered =
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1 &&
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1;
        }
        if (covered) found.push(`${el.tagName} ${el.getAttribute("href") ?? el.id}`);
      }
      return found;
    });
    expect(overlaps).toEqual([]);
  });

  test("causes no horizontal scrolling while visible (#84 AC4)", async ({ page }) => {
    await page.goto("/");
    await scrollPastHeroAction(page);
    await barOf(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe("no enquiry bar (#57 AC3, #84 AC3)", () => {
  test.describe("at 1280 px with JavaScript", () => {
    test.use({ viewport: { width: 1280, height: 800 } });
    test("no visible bar at the top or after scrolling", async ({ page }) => {
      await page.goto("/");
      expect(await visibleBarLinks(page)).toBe(0);
      await page.evaluate(() => window.scrollTo(0, 600));
      expect(await visibleBarLinks(page)).toBe(0);
    });

    test("no visible bar after the hero's action has scrolled out (#84 AC3)", async ({ page }) => {
      await page.goto("/");
      await scrollPastHeroAction(page);
      await settle(page);
      expect(await visibleBarLinks(page)).toBe(0);
    });
  });

  test.describe("at 390 px without JavaScript", () => {
    test.use({ viewport: MOBILE, javaScriptEnabled: false });
    test("no visible bar", async ({ page }) => {
      await page.goto("/");
      expect(await visibleBarLinks(page)).toBe(0);
    });

    test("no visible bar after the hero's action has scrolled out (#84 AC3)", async ({ page }) => {
      await page.goto("/");
      await scrollPastHeroAction(page);
      expect(await visibleBarLinks(page)).toBe(0);
    });
  });
});
