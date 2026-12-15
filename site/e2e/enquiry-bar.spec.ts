import { expect, test, type Page } from "@playwright/test";
import { markBar, visibleBarLinks } from "./support/enquiry-bar";

const MOBILE = { width: 390, height: 844 };

const barOf = async (page: Page) => {
  await expect.poll(async () => (await visibleBarLinks(page)) > 0).toBe(true);
  const found = await markBar(page);
  expect(found).not.toBeNull();
  return found!;
};

test.describe("enquiry bar at 390 px with JavaScript (AC3)", () => {
  test.use({ viewport: MOBILE });

  test("is fixed in the lower part of the viewport at the top of the page (AC3)", async ({
    page,
  }) => {
    await page.goto("/");
    const { bar } = await barOf(page);
    const box = await bar.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height / 2).toBeGreaterThan(MOBILE.height / 2);
    expect(box!.y + box!.height).toBeLessThanOrEqual(MOBILE.height + 1);
  });

  test("hides, unfocusable, while the footer is in view and returns at the top (AC3)", async ({
    page,
  }) => {
    await page.goto("/");
    const { link } = await barOf(page);
    await page.getByRole("contentinfo").evaluate((el) => el.scrollIntoView({ block: "start" }));
    await expect(link).toBeHidden();
    const focused = await link.evaluate((el) => {
      (el as HTMLElement).focus();
      return document.activeElement === el;
    });
    expect(focused).toBe(false);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(link).toBeVisible();
  });

  test("hides while the enquiry section is in view, where it exists (AC3)", async ({ page }) => {
    await page.goto("/");
    const { link } = await barOf(page);
    const section = page.locator("#anfrage");
    if ((await section.count()) === 0) return;
    await section.evaluate((el) => el.scrollIntoView({ block: "start" }));
    await expect(link).toBeHidden();
  });

  test("never covers an element focused by keyboard (AC3)", async ({ page }) => {
    await page.goto("/");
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
});

test.describe("no enquiry bar (AC3)", () => {
  test.describe("at 1280 px with JavaScript", () => {
    test.use({ viewport: { width: 1280, height: 800 } });
    test("no visible bar at the top or after scrolling", async ({ page }) => {
      await page.goto("/");
      expect(await visibleBarLinks(page)).toBe(0);
      await page.evaluate(() => window.scrollTo(0, 600));
      expect(await visibleBarLinks(page)).toBe(0);
    });
  });

  test.describe("at 390 px without JavaScript", () => {
    test.use({ viewport: MOBILE, javaScriptEnabled: false });
    test("no visible bar", async ({ page }) => {
      await page.goto("/");
      expect(await visibleBarLinks(page)).toBe(0);
    });
  });
});
