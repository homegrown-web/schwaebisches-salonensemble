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
    const overlaps: string[] = [];
    for (let i = 0; i < 150; i++) {
      await page.keyboard.press("Tab");
      const r = await page.evaluate(() => {
        const active = document.activeElement;
        if (!active || active === document.body) return { done: true as const };
        const bars = Array.from(document.querySelectorAll("[data-e2e-enquiry-bar]"));
        const bar = bars[0];
        if (!bar || bar.contains(active) || !bar.checkVisibility({ visibilityProperty: true })) {
          return { done: false as const, covered: false, name: "" };
        }
        const a = active.getBoundingClientRect();
        const b = bar.getBoundingClientRect();
        const covered =
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1 &&
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1;
        return {
          done: false as const,
          covered,
          name: `${active.tagName} ${active.getAttribute("href") ?? active.id}`,
        };
      });
      if (r.done) break;
      if (r.covered) overlaps.push(r.name);
    }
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
