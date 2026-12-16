import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";
import { readEntry } from "../tests/content";
import { ui } from "../src/i18n/ui";
import { colorToken } from "./support/tokens";
import { expectNoScriptIn } from "./support/no-script";

// Facts come from the content entry and the heading from the UI strings;
// neither is retyped here (.claude/rules/testing.md).
const ENTRY_URL = new URL("../src/content/facts/de/facts.yaml", import.meta.url);

function facts() {
  const entry = readEntry(ENTRY_URL);
  const list = entry["facts"] as { value: unknown; label: unknown }[];
  return list.map((f) => ({ value: String(f.value).trim(), label: String(f.label).trim() }));
}

function heading() {
  const h = (ui.de as unknown as { factBand?: { heading?: string } }).factBand?.heading;
  if (!h) throw new Error("ui.de.factBand.heading is missing");
  return h;
}

/** The element right after the hero section inside main. */
function band(page: Page): Locator {
  return page.locator("main > section").first().locator("xpath=following-sibling::*[1]");
}

// ADR 0009: structure checks (@structure) run once at mobile; rendering
// checks run in both engines at the presets they check.
test.describe("mobile", () => {
  test.use(mobile);

  test(
    "one list item per fact in entry order, value before label (AC2)",
    { tag: "@structure" },
    async ({ page }) => {
      const expected = facts();
      await page.goto("/");
      const el = band(page);
      await expect(el.getByRole("list")).toHaveCount(1);
      const items = el.getByRole("listitem");
      await expect(items).toHaveCount(expected.length);

      const actual = await items.evaluateAll((nodes) =>
        nodes.map((n) => ({
          parts: [...n.children].map((c) => (c.textContent ?? "").trim()),
          text: (n.textContent ?? "").trim(),
        })),
      );
      expect(actual.map((a) => a.parts)).toEqual(expected.map((f) => [f.value, f.label]));
    },
  );

  test("fact band adds no script (AC6)", { tag: "@structure" }, async ({ page }) => {
    await page.goto("/");
    await expect(band(page)).toHaveAccessibleName(heading());
    await expectNoScriptIn(band(page));
  });
});

for (const preset of [mobile, desktop]) {
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test("fact band is the first element after the hero, a region named by a hidden h2 (AC1)", async ({
      page,
    }) => {
      const name = heading();
      await page.goto("/");
      const el = band(page);
      await expect(el).toHaveCount(1);
      expect(await el.evaluate((e) => e.tagName.toLowerCase())).toBe("section");
      await expect(el).toHaveAccessibleName(name);
      await expect(page.getByRole("region", { name, exact: true })).toHaveCount(1);

      const h2 = el.getByRole("heading", { level: 2, name, exact: true });
      await expect(h2).toHaveCount(1);
      const box = await h2.evaluate((e) => {
        const r = e.getBoundingClientRect();
        const s = getComputedStyle(e);
        return { w: r.width, h: r.height, display: s.display, visibility: s.visibility };
      });
      // Visually hidden, but not removed from the accessibility tree.
      expect(box.display).not.toBe("none");
      expect(box.visibility).toBe("visible");
      expect(box.w).toBeLessThanOrEqual(1);
      expect(box.h).toBeLessThanOrEqual(1);
    });
  });
}

for (const [preset, width] of [
  [mobile, 390],
  [desktop, 1280],
] as const) {
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test(`no horizontal scrolling and every fact within the viewport at ${width}px (AC5)`, async ({
      page,
    }) => {
      const count = facts().length;
      await page.goto("/");
      const items = band(page).getByRole("listitem");
      await expect(items).toHaveCount(count);
      const r = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        vw: document.documentElement.clientWidth,
      }));
      expect(r.overflow).toBeLessThanOrEqual(0);
      const boxes = await items.evaluateAll((nodes) =>
        nodes.map((n) => {
          const b = n.getBoundingClientRect();
          return { left: b.left, right: b.right };
        }),
      );
      for (const b of boxes) {
        expect(b.left).toBeGreaterThanOrEqual(0);
        expect(b.right).toBeLessThanOrEqual(r.vw + 0.5);
      }
    });
  });
}

for (const preset of [mobile, desktop]) {
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test("value and label meet 4.5:1 against the surface colour (AC6)", async ({ page }) => {
      await page.goto("/");
      const el = band(page);
      await expect(el.getByRole("listitem")).not.toHaveCount(0);
      const surface = await colorToken(page, "--color-surface");
      const bandBg = await el.evaluate((e) => getComputedStyle(e).backgroundColor);
      expect(bandBg).toBe(surface);

      const ratios = await el.evaluate((section, bg) => {
        const parse = (c: string) => {
          const m = c.match(/[\d.]+/g)!.map(Number);
          return { r: m[0]!, g: m[1]!, b: m[2]!, a: m[3] ?? 1 };
        };
        const lum = ({ r, g, b }: { r: number; g: number; b: number }) => {
          const f = (v: number) => {
            const s = v / 255;
            return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
        };
        const back = parse(bg);
        const out: number[] = [];
        for (const item of section.querySelectorAll("li")) {
          for (const part of item.children) {
            const fg = parse(getComputedStyle(part).color);
            const mixed = {
              r: fg.r * fg.a + back.r * (1 - fg.a),
              g: fg.g * fg.a + back.g * (1 - fg.a),
              b: fg.b * fg.a + back.b * (1 - fg.a),
            };
            const [hi, lo] = [lum(mixed), lum(back)].sort((x, y) => y - x) as [number, number];
            out.push((hi + 0.05) / (lo + 0.05));
          }
        }
        return out;
      }, surface);
      expect(ratios.length).toBeGreaterThan(0);
      for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
    });
  });
}
