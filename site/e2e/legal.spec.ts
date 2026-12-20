import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { mobile } from "./support/viewport";

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

/** Visible text of the page's main region, with line breaks between blocks. */
const mainText = async (page: Page) => (await page.locator("main").innerText()).trim();

test.describe("imprint (#158)", () => {
  test.use(mobile);

  test(
    "names a postal address and an e-mail address, no partnership, no TMG and no OS platform (AC1)",
    { tag: "@structure" },
    async ({ page }) => {
      await page.goto("/impressum/");
      const main = await mainText(page);

      // Street with house number, then postcode and town (German address).
      expect(main).toMatch(/\p{L}{3,}\.?\s+\d{1,4}\s?[a-z]?\s*[,;·|]?\s*\d{5}\s+\p{Lu}/u);
      expect(main).toMatch(EMAIL);

      expect(main).not.toMatch(/\bGbR\b/);
      expect(main).not.toMatch(/Gesellschaft bürgerlichen Rechts/i);
      expect(main).not.toMatch(/vertreten durch/i);
      expect(main).not.toMatch(/Gesellschafter/i);
      expect(main).not.toMatch(/\bTMG\b/);
      expect(main).not.toMatch(/Telemediengesetz/i);
      expect(main).not.toMatch(/OS-Plattform/i);
      expect(main).not.toMatch(/ec\.europa\.eu\/consumers\/odr/i);
      await expect(page.locator('main a[href*="ec.europa.eu/consumers/odr"]')).toHaveCount(0);
    },
  );
});

test.describe("legal pages: e-mail addresses (#158)", () => {
  test.use(mobile);

  for (const path of ["/impressum/", "/datenschutz/"]) {
    test(
      `${path}: every e-mail address in the text is a mailto link to that address (AC2)`,
      { tag: "@structure" },
      async ({ page }) => {
        await page.goto(path);
        const found = await page.locator("main").evaluate((main, source) => {
          const pattern = new RegExp(source, "g");
          const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
          const result: { address: string; href: string | null }[] = [];
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            for (const match of node.textContent?.matchAll(pattern) ?? []) {
              const link = node.parentElement?.closest("a");
              result.push({ address: match[0], href: link?.getAttribute("href") ?? null });
            }
          }
          return result;
        }, EMAIL.source);

        // The imprint names an e-mail address (AC1), so it always has one to check.
        if (path === "/impressum/") expect(found.length).toBeGreaterThan(0);
        for (const { address, href } of found) {
          expect(href, address).toBe(`mailto:${address}`);
        }
      },
    );
  }
});
