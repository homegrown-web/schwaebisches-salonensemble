import type { Page } from "@playwright/test";
import { fillProviderTokens, providerFrom } from "../src/build/provider";
import { readEntry, text, type ContentEntry } from "../tests/content";
import { ui } from "../src/i18n/ui";
import { lowContrastText } from "./support/contrast";
import { markBar } from "./support/enquiry-bar";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";

const t = ui.de.header;
const PAGES = ["/", "/impressum/", "/datenschutz/", "/404.html"];
const LEGAL = [
  { path: "/impressum/", file: "impressum" },
  { path: "/datenschutz/", file: "datenschutz" },
];
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const footerEntry = () =>
  readEntry(new URL("../src/content/footer/de/footer.yaml", import.meta.url));
const legalEntry = (file: string) =>
  readEntry(new URL(`../src/content/legal/de/${file}.yaml`, import.meta.url));

interface Section {
  heading?: string;
  paragraphs: string[];
}
const sections = (e: ContentEntry) => e["sections"] as Section[];

const footer = (page: Page) => page.getByRole("contentinfo");

for (const path of PAGES) {
  test.describe(`footer on ${path}`, () => {
    test.describe("mobile", () => {
      test.use(mobile);

      test(
        "one footer is the contentinfo landmark and comes after main (AC1)",
        { tag: "@structure" },
        async ({ page }) => {
          await page.goto(path);
          await expect(footer(page)).toHaveCount(1);
          await expect(page.getByRole("contentinfo")).toHaveCount(1);
          await expect(footer(page).getByRole("contentinfo")).toHaveCount(0);
          const after = await footer(page).evaluate((f) => {
            const main = document.querySelector("main");
            return !!main && !!(main.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING);
          });
          expect(after).toBe(true);
        },
      );
    });

    // Both presets: the visible header links are four fewer at 390 px.
    for (const preset of [mobile, desktop]) {
      test.describe(preset.viewportPreset, () => {
        test.use(preset);

        test("own navigation name, section jump links, legal links, credits and claim (AC1)", async ({
          page,
        }) => {
          await page.goto(path);
          const headerHrefs = await page
            .locator("header")
            .getByRole("navigation", { name: t.navLabel })
            .getByRole("link")
            .evaluateAll((as) => as.map((a) => a.getAttribute("href")));
          const navs = footer(page).getByRole("navigation");
          const count = await navs.count();
          expect(count).toBeGreaterThan(0);
          for (let i = 0; i < count; i++) {
            const name = await navs.nth(i).evaluate((el) => el.getAttribute("aria-label"));
            const labelled = await navs.nth(i).getAttribute("aria-labelledby");
            expect(name || labelled).toBeTruthy();
            expect(name).not.toBe(t.navLabel);
          }
          const hrefs = await footer(page)
            .getByRole("link")
            .evaluateAll((as) => as.map((a) => a.getAttribute("href")));
          for (const h of headerHrefs) expect(hrefs).toContain(h);
          expect(hrefs).toContain("/impressum/");
          expect(hrefs).toContain("/datenschutz/");

          const content = norm((await footer(page).textContent()) ?? "");
          const entry = footerEntry();
          expect(content).toContain(norm(text(entry, "credits")));
          for (const line of entry["claim"] as string[]) expect(content).toContain(norm(line));
        });
      });
    }
  });
}

test.describe("legal pages (AC2)", () => {
  test.use(mobile);

  test(
    "each has its own title, one h1 with the entry title and its paragraphs",
    { tag: "@structure" },
    async ({ page }) => {
      const titles: string[] = [];
      const sample = providerFrom({}, "development");
      for (const { path, file } of LEGAL) {
        await page.goto(path);
        const entry = legalEntry(file);
        titles.push(await page.title());
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(text(entry, "title"));
        const main = norm((await page.locator("main").textContent()) ?? "");
        // Outside production the page fills provider tokens with the sample values (#160 AC3).
        const shown = (s: string) => norm(fillProviderTokens(s, sample));
        for (const s of sections(entry)) {
          if (s.heading) expect(main).toContain(shown(s.heading));
          for (const p of s.paragraphs) expect(main).toContain(shown(p));
        }
      }
      expect(titles.every((x) => x.trim() !== "")).toBe(true);
      await page.goto("/");
      titles.push(await page.title());
      expect(new Set(titles).size).toBe(titles.length);
    },
  );
});

for (const preset of [mobile, desktop]) {
  const width = preset.viewport.width;
  test.describe(`${width} px layout (AC5), ${preset.viewportPreset}`, () => {
    test.use(preset);

    for (const path of ["/", "/impressum/", "/datenschutz/"]) {
      test(`${path}: no horizontal scrolling, 44 px links, contrast`, async ({ page }) => {
        await page.goto(path);

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);

        const bar = path === "/" && width === 390 ? await markBar(page) : null;
        const links = [footer(page).getByRole("link"), ...(bar ? [bar.bar.getByRole("link")] : [])];
        for (const l of links) {
          const boxes = await l.evaluateAll((as) =>
            as.map((a) => {
              const b = a.getBoundingClientRect();
              return { href: a.getAttribute("href"), w: b.width, h: b.height };
            }),
          );
          expect(boxes.length).toBeGreaterThan(0);
          for (const b of boxes) {
            expect(b.w, `width of ${b.href}`).toBeGreaterThanOrEqual(44);
            expect(b.h, `height of ${b.href}`).toBeGreaterThanOrEqual(44);
          }
        }

        const contrastScopes = [footer(page), ...(bar ? [bar.bar] : [])];
        if (path !== "/") contrastScopes.push(page.locator("main"));
        for (const scope of contrastScopes) {
          expect(await lowContrastText(scope)).toEqual([]);
        }
      });
    }
  });
}
