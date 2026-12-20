import type { Locator, Page } from "@playwright/test";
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
      test(`${path}: no horizontal scrolling, footer links >= 24 px at body line pitch, bar links 44 px, contrast (#178 AC2)`, async ({
        page,
      }) => {
        await page.goto(path);

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);

        const sizes = async (l: Locator) =>
          l.evaluateAll((as) =>
            as.map((a) => {
              const b = a.getBoundingClientRect();
              return { href: a.getAttribute("href"), w: b.width, h: b.height };
            }),
          );

        // Footer links: WCAG 2.2 AA 2.5.8 minimum (#178 AC2).
        const footerBoxes = await sizes(footer(page).getByRole("link"));
        expect(footerBoxes.length).toBeGreaterThan(0);
        for (const b of footerBoxes) {
          expect(b.w, `width of ${b.href}`).toBeGreaterThanOrEqual(24);
          expect(b.h, `height of ${b.href}`).toBeGreaterThanOrEqual(24);
        }

        // Consecutive single-line links in a footer list sit no further apart
        // (top to top) than the body text's line height (#178 AC2).
        const pitch = await footer(page).evaluate((f) => {
          const bodyLine = parseFloat(getComputedStyle(document.body).lineHeight);
          const pairs: { from: string | null; to: string | null; pitch: number }[] = [];
          for (const list of f.querySelectorAll("ul, ol")) {
            const links = [...list.querySelectorAll(":scope > li")]
              .map((li) => li.querySelector("a"))
              .filter((a): a is HTMLAnchorElement => !!a && a.checkVisibility());
            for (let i = 1; i < links.length; i++) {
              const prev = links[i - 1]!;
              const next = links[i]!;
              const p = prev.getBoundingClientRect();
              // A link whose text wraps onto a second line needs more than one line pitch.
              const range = document.createRange();
              range.selectNodeContents(prev);
              const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
              if (lines.size > 1) continue;
              pairs.push({
                from: prev.getAttribute("href"),
                to: next.getAttribute("href"),
                pitch: next.getBoundingClientRect().top - p.top,
              });
            }
          }
          return { bodyLine, pairs };
        });
        expect(pitch.bodyLine).toBeGreaterThan(0);
        expect(pitch.pairs.length).toBeGreaterThan(0);
        for (const pair of pitch.pairs) {
          expect(pair.pitch, `${pair.from} -> ${pair.to}`).toBeLessThanOrEqual(pitch.bodyLine + 1);
        }

        // The mobile enquiry bar keeps 44 px targets.
        const bar = path === "/" && width === 390 ? await markBar(page) : null;
        if (bar) {
          const barBoxes = await sizes(bar.bar.getByRole("link"));
          expect(barBoxes.length).toBeGreaterThan(0);
          for (const b of barBoxes) {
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
