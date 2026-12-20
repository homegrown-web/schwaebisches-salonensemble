import { existsSync } from "node:fs";
import type { Page } from "@playwright/test";
import { dist, htmlFiles, toPath } from "./support/built-pages";
import { expect, test } from "./support/test";
import { fontToken } from "./support/tokens";
import { desktop, mobile } from "./support/viewport";
import { readEntry, text } from "../tests/content";
import { siteConfig } from "../src/site.config";
import { ui } from "../src/i18n/ui";

// Issue #151: Playfair Display replaces Bodoni Moda as the display font.
// Families and weights are compared with the tokens through probe elements,
// never with today's values. Without a build this file lists no per-page
// tests; a11y-dist.spec.ts then fails.

const HERO_URL = new URL("../src/content/hero/de/hero.yaml", import.meta.url);

/** Computed weight of `--font-weight-display`, or null when the token is unset. */
async function displayWeight(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(
      "--font-weight-display",
    );
    if (raw.trim() === "") return null;
    const el = document.createElement("span");
    el.style.fontWeight = "var(--font-weight-display)";
    document.body.append(el);
    const out = getComputedStyle(el).fontWeight;
    el.remove();
    return out;
  });
}

const paths = existsSync(dist) ? htmlFiles(dist).map(toPath).sort() : [];

for (const preset of [mobile, desktop]) {
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    for (const path of paths) {
      test(`${path}: --font-display is Playfair Display with a serif fallback (AC2)`, async ({
        page,
      }) => {
        await page.goto(path);
        const display = await fontToken(page, "--font-display");
        expect(display).toMatch(/^["']?Playfair Display\b/);
        expect(display).toMatch(/,\s*serif$/);
      });

      test(`${path}: every visible text in the display font, the header wordmark included, uses --font-weight-display (AC3)`, async ({
        page,
      }) => {
        await page.goto(path);
        const display = await fontToken(page, "--font-display");
        const weight = await displayWeight(page);
        expect(weight, "--font-weight-display is defined").not.toBeNull();

        const found = await page.evaluate((family) => {
          const out: { tag: string; text: string; weight: string }[] = [];
          for (const el of document.body.querySelectorAll("*")) {
            const s = getComputedStyle(el);
            if (s.fontFamily !== family) continue;
            const ownText = [...el.childNodes]
              .filter((n) => n.nodeType === Node.TEXT_NODE)
              .map((n) => n.textContent ?? "")
              .join("")
              .trim();
            if (ownText === "") continue;
            if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
            out.push({
              tag: el.tagName.toLowerCase(),
              text: ownText.slice(0, 40),
              weight: s.fontWeight,
            });
          }
          return out;
        }, display);

        expect(found.length).toBeGreaterThan(0);
        expect(found.filter((f) => f.weight !== weight)).toEqual([]);

        const mark = page
          .getByRole("banner")
          .getByRole("link", { name: siteConfig.name, exact: true });
        const markParts = await mark.evaluate((el) => {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          const out: { font: string; weight: string }[] = [];
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            if ((n.textContent ?? "").trim() === "") continue;
            const s = getComputedStyle(n.parentElement!);
            out.push({ font: s.fontFamily, weight: s.fontWeight });
          }
          return out;
        });
        expect(markParts.length).toBeGreaterThan(0);
        for (const p of markParts) expect(p).toEqual({ font: display, weight });
      });
    }

    test("start page: body text and navigation use --font-body (AC4)", async ({ page }) => {
      await page.goto("/");
      const body = await fontToken(page, "--font-body");
      const lead = text(readEntry(HERO_URL), "lead");

      const bodyFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
      expect(bodyFont).toBe(body);

      const leadFont = await page
        .locator("#top")
        .getByText(lead, { exact: true })
        .evaluate((el) => getComputedStyle(el).fontFamily);
      expect(leadFont).toBe(body);

      const nav = page.getByRole("banner").getByRole("navigation", { name: ui.de.header.navLabel });
      const navFonts = await nav
        .getByRole("link")
        .evaluateAll((links) => links.map((a) => getComputedStyle(a).fontFamily));
      expect(navFonts.length).toBeGreaterThan(0);
      for (const f of navFonts) expect(f).toBe(body);
    });
  });
}
