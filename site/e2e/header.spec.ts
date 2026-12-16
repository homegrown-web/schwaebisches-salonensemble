import type { Page } from "@playwright/test";
import { siteConfig } from "../src/site.config";
import { ui } from "../src/i18n/ui";
import { colorToken, fontToken } from "./support/tokens";
import { expectNoScriptIn } from "./support/no-script";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";

const t = ui.de.header;
const PAGES = ["/", "/404.html"];
const HREFS = ["/#anlaesse", "/#hoeren", "/#referenzen", "/#ensemble", "/#anfrage"];

const header = (page: Page) => page.locator("header").first();
const nav = (page: Page) => header(page).getByRole("navigation", { name: t.navLabel });
const enquiry = (page: Page) => nav(page).locator('a[href="/#anfrage"]');

for (const path of PAGES) {
  test.describe(`header on ${path}`, () => {
    test.describe("1280 px (desktop)", () => {
      test.use(desktop);

      // Structure at desktop (ADR 0009): at 390 px four of the links are hidden.
      test(
        "nav has the five links in order and the wordmark links to /#top (AC1-3)",
        { tag: "@structure" },
        async ({ page }) => {
          await page.goto(path);
          await expect(page.locator("header")).toHaveCount(1);
          await expect(nav(page)).toHaveCount(1);
          const hrefs = await nav(page)
            .getByRole("link")
            .evaluateAll((as) => as.map((a) => a.getAttribute("href")));
          expect(hrefs).toEqual(HREFS);
          const mark = header(page).getByRole("link", { name: siteConfig.name, exact: true });
          await expect(mark).toHaveAttribute("href", "/#top");
        },
      );

      test("1280 px: five links visible in one row, enquiry styled apart (AC2, AC4)", async ({
        page,
      }) => {
        await page.goto(path);
        const links = nav(page).getByRole("link");
        await expect(links).toHaveCount(5);
        const tops: number[] = [];
        for (const l of await links.all()) {
          await expect(l).toBeVisible();
          const b = (await l.boundingBox())!;
          tops.push(b.y + b.height / 2);
        }
        expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(8);
        const styles = await nav(page)
          .getByRole("link")
          .evaluateAll((as) =>
            as.map((a) => {
              const s = getComputedStyle(a);
              return `${s.color}|${s.fontWeight}`;
            }),
          );
        expect(styles[4]).not.toBe(styles[0]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      });
    });

    test.describe("390 px (mobile)", () => {
      test.use(mobile);

      test("390 px: only the outlined enquiry link remains (AC4)", async ({ page }) => {
        await page.goto(path);
        const link = await colorToken(page, "--color-link");
        await expect(enquiry(page)).toBeVisible();
        const border = await enquiry(page).evaluate((el) => {
          const s = getComputedStyle(el);
          return { style: s.borderTopStyle, width: parseFloat(s.borderTopWidth), color: s.color };
        });
        expect(border.style).toBe("solid");
        expect(border.width).toBeGreaterThan(0);
        expect(border.color).toBe(link);
        for (const href of HREFS.slice(0, 4)) {
          const a = nav(page).locator(`a[href="${href}"]`);
          await expect(a).toBeHidden();
        }
        await expect(nav(page).getByRole("link")).toHaveCount(1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      });

      test("header has no client JavaScript (AC8)", { tag: "@structure" }, async ({ page }) => {
        await page.goto(path);
        await expectNoScriptIn(page.locator("header"));
      });
    });

    for (const preset of [mobile, desktop]) {
      test.describe(preset.viewportPreset, () => {
        test.use(preset);

        test("wordmark: every text part in text colour and display font (AC3)", async ({
          page,
        }) => {
          await page.goto(path);
          const text = await colorToken(page, "--color-text");
          const display = await fontToken(page, "--font-display");
          const mark = header(page).getByRole("link", { name: siteConfig.name, exact: true });
          const parts = await mark.evaluate((el) => {
            const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            const out: { text: string; color: string; font: string }[] = [];
            for (let n = walker.nextNode(); n; n = walker.nextNode()) {
              const s = getComputedStyle(n.parentElement!);
              out.push({ text: n.textContent ?? "", color: s.color, font: s.fontFamily });
            }
            return out;
          });
          const nonEmpty = parts.filter((p) => p.text.trim() !== "");
          expect(nonEmpty.length).toBeGreaterThan(0);
          for (const p of nonEmpty) {
            expect(p.color).toBe(text);
            expect(p.font).toBe(display);
          }
        });

        test("skip link is first Tab stop, hidden until focus, moves focus into main (AC5)", async ({
          page,
        }) => {
          await page.goto(path);
          const skip = page.getByRole("link", { name: t.skipLink, exact: true });
          await expect(skip).toHaveCount(1);
          const before = await skip.evaluate((el) => {
            const b = el.getBoundingClientRect();
            const s = getComputedStyle(el);
            const offscreen = b.right <= 0 || b.bottom <= 0 || b.width <= 1 || b.height <= 1;
            return offscreen || s.opacity === "0" || s.clip !== "auto";
          });
          expect(before).toBe(true);
          await page.keyboard.press("Tab");
          await expect(skip).toBeFocused();
          await expect(skip).toBeInViewport({ ratio: 1 });
          const b = (await skip.boundingBox())!;
          expect(b.width).toBeGreaterThan(8);
          expect(b.height).toBeGreaterThan(8);
          await page.keyboard.press("Enter");
          const inMain = await page.evaluate(() => {
            const a = document.activeElement;
            const main = document.querySelector("main");
            return !!a && !!main && main.contains(a);
          });
          expect(inMain).toBe(true);
        });

        test("header is sticky at top and above content (AC6)", async ({ page }) => {
          await page.goto(path);
          await page.evaluate(() => {
            const s = document.createElement("div");
            s.style.height = "3000px";
            document.querySelector("main")!.append(s);
          });
          await page.evaluate(() => window.scrollTo(0, 1500));
          const r = await header(page).evaluate((el) => {
            const b = el.getBoundingClientRect();
            const hit = document.elementFromPoint(b.left + b.width / 2, b.top + 2);
            return { top: b.top, covers: !!hit && el.contains(hit) };
          });
          expect(Math.abs(r.top)).toBeLessThan(1);
          expect(r.covers).toBe(true);
        });

        test("all header links: accent outline, >= 24 px, contrast >= 4.5 (AC9)", async ({
          page,
        }) => {
          await page.goto(path);
          const accent = await colorToken(page, "--color-accent");
          const links = header(page).getByRole("link");
          const n = await links.count();
          expect(n).toBeGreaterThanOrEqual(2);
          for (let i = 0; i < n; i++) {
            const l = links.nth(i);
            if (!(await l.isVisible())) continue;
            await l.focus();
            await page.keyboard.press("Shift+Tab");
            await page.keyboard.press("Tab");
            await expect(l).toBeFocused();
            const r = await l.evaluate((el) => {
              const parse = (c: string) => {
                const m = c.match(/[\d.]+/g)!.map(Number);
                return { r: m[0]!, g: m[1]!, b: m[2]!, a: m[3] ?? 1 };
              };
              const over = (fg: ReturnType<typeof parse>, bg: ReturnType<typeof parse>) => ({
                r: fg.r * fg.a + bg.r * (1 - fg.a),
                g: fg.g * fg.a + bg.g * (1 - fg.a),
                b: fg.b * fg.a + bg.b * (1 - fg.a),
                a: 1,
              });
              const lum = (c: { r: number; g: number; b: number }) => {
                const f = (v: number) => {
                  const x = v / 255;
                  return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
                };
                return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
              };
              const hdr = el.closest("header")!;
              const page = parse(getComputedStyle(document.body).backgroundColor);
              const pageBg =
                page.a === 0
                  ? { r: 255, g: 255, b: 255, a: 1 }
                  : over(page, { r: 255, g: 255, b: 255, a: 1 });
              const bg = over(parse(getComputedStyle(hdr).backgroundColor), pageBg);
              const fg = over(parse(getComputedStyle(el).color), bg);
              const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a) as [number, number];
              const s = getComputedStyle(el);
              const box = el.getBoundingClientRect();
              return {
                ratio: (hi + 0.05) / (lo + 0.05),
                outlineStyle: s.outlineStyle,
                outlineWidth: parseFloat(s.outlineWidth),
                outlineColor: s.outlineColor,
                w: box.width,
                h: box.height,
              };
            });
            expect(r.outlineStyle).not.toBe("none");
            expect(r.outlineWidth).toBeGreaterThan(0);
            expect(r.outlineColor).toBe(accent);
            expect(r.w).toBeGreaterThanOrEqual(24);
            expect(r.h).toBeGreaterThanOrEqual(24);
            expect(r.ratio).toBeGreaterThanOrEqual(4.5);
          }
        });
      });
    }
  });
}

for (const preset of [mobile, desktop]) {
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test("following /#top from further down leaves the target below the header (AC6)", async ({
      page,
    }) => {
      await page.goto("/");
      await page.evaluate(() => {
        const s = document.createElement("div");
        s.style.height = "3000px";
        document.querySelector("main")!.append(s);
        window.scrollTo(0, 2000);
      });
      await page.getByRole("link", { name: siteConfig.name, exact: true }).click();
      await expect(page).toHaveURL(/#top$/);
      const r = await page.evaluate(() => {
        const target = document.getElementById("top")!.getBoundingClientRect();
        const h = document.querySelector("header")!.getBoundingClientRect();
        return { targetTop: target.top, headerBottom: h.bottom };
      });
      expect(r.targetTop).toBeGreaterThanOrEqual(r.headerBottom - 1);
    });

    test("no focused element lies under the sticky header while tabbing (AC6)", async ({
      page,
    }) => {
      await page.goto("/");
      await page.evaluate(() => {
        const s = document.createElement("div");
        s.style.height = "1200px";
        const a = document.createElement("a");
        a.href = "#x";
        a.textContent = "late link";
        document.querySelector("main")!.append(s, a);
      });
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press("Tab");
        const r = await page.evaluate(() => {
          const el = document.activeElement;
          const h = document.querySelector("header");
          if (!el || !h || h.contains(el) || el === document.body) return null;
          return {
            top: el.getBoundingClientRect().top,
            headerBottom: h.getBoundingClientRect().bottom,
          };
        });
        if (r) expect(r.top).toBeGreaterThanOrEqual(r.headerBottom - 1);
      }
    });
  });
}
