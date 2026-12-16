import { type Locator, type Page } from "@playwright/test";
import { readEntry } from "../tests/content";
import { lowContrastText } from "./support/contrast";
import { expectNoScriptIn } from "./support/no-script";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";

// Texts come from the content entry; none is retyped here (.claude/rules/testing.md).
const ENTRY_URL = new URL("../src/content/frame/de/frame.yaml", import.meta.url);
const norm = (v: unknown) => String(v).replace(/\s+/g, " ").trim();

function facts() {
  const list = readEntry(ENTRY_URL)["facts"] as Record<string, unknown>[];
  return list.map((f) => ({ term: norm(f["term"]), value: norm(f["value"]) }));
}

function steps() {
  const list = readEntry(ENTRY_URL)["steps"] as Record<string, unknown>[];
  return list.map((s) => ({ title: norm(s["title"]), text: norm(s["text"]) }));
}

const section = (page: Page): Locator => page.locator("main section#rahmen");

// ADR 0009: structure tests run once, at mobile; rendering tests at both
// presets, in both engines.
test.use(mobile);

test(
  "section is named by its h2 and sits after #referenzen and before #ensemble (AC1)",
  { tag: "@structure" },
  async ({ page }) => {
    await page.goto("/");
    const el = section(page);
    await expect(el).toHaveCount(1);
    const h2 = el.getByRole("heading", { level: 2 });
    await expect(h2).toHaveCount(1);
    const name = norm(await h2.innerText());
    expect(name.length).toBeGreaterThan(0);
    await expect(el).toHaveAccessibleName(name);

    const order = await page.evaluate(() => {
      const rahmen = document.querySelector("main section#rahmen")!;
      const rel = (id: string) => {
        const other = document.querySelector(`main #${id}`);
        if (!other) return "absent";
        const pos = rahmen.compareDocumentPosition(other);
        return pos & Node.DOCUMENT_POSITION_PRECEDING ? "before" : "after";
      };
      return { referenzen: rel("referenzen"), ensemble: rel("ensemble") };
    });
    expect(["before", "absent"]).toContain(order.referenzen);
    expect(["after", "absent"]).toContain(order.ensemble);
  },
);

test(
  "facts render as one description list, one term and value per fact in content order (AC2)",
  { tag: "@structure" },
  async ({ page }) => {
    const expected = facts();
    expect(expected.length).toBeGreaterThan(0);
    await page.goto("/");
    const el = section(page);
    await expect(el.locator("dl")).toHaveCount(1);
    const rendered = await el.locator("dl").evaluate((dl) => {
      const n = (t: string | null) => (t ?? "").replace(/\s+/g, " ").trim();
      return {
        terms: [...dl.querySelectorAll("dt")].map((d) => n(d.textContent)),
        values: [...dl.querySelectorAll("dd")].map((d) => n(d.textContent)),
        // Each dt is directly followed by its dd (siblings, possibly inside a div per pair).
        paired: [...dl.querySelectorAll("dt")].every(
          (dt) => dt.nextElementSibling?.tagName.toLowerCase() === "dd",
        ),
      };
    });
    expect(rendered.terms).toEqual(expected.map((f) => f.term));
    expect(rendered.values).toEqual(expected.map((f) => f.value));
    expect(rendered.paired).toBe(true);
  },
);

test(
  "steps render as an ordered list in content order with number, title and text (AC3)",
  { tag: "@structure" },
  async ({ page }) => {
    const expected = steps();
    expect(expected.length).toBeGreaterThan(0);
    await page.goto("/");
    const el = section(page);
    await expect(el.locator("ol")).toHaveCount(1);
    const items = el.locator("ol > li");
    await expect(items).toHaveCount(expected.length);

    for (const [i, s] of expected.entries()) {
      const item = items.nth(i);
      const visible = norm(await item.innerText());
      expect(visible).toContain(s.title);
      expect(visible).toContain(s.text);
      expect(visible.indexOf(s.title)).toBeLessThan(visible.indexOf(s.text));
      // The item shows its number (e.g. "1", "01" or "1.").
      expect(visible).toMatch(new RegExp(`(^|\\D)0*${i + 1}(\\D|$)`));
    }
  },
);

test("the section loads no client JavaScript (AC6)", { tag: "@structure" }, async ({ page }) => {
  await page.goto("/");
  await expectNoScriptIn(section(page));
});

for (const preset of [mobile, desktop]) {
  const width = preset.viewport.width;
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test("each step's visible number is hidden from assistive technology, so it is not read twice (AC3)", async ({
      page,
    }) => {
      const expected = steps();
      await page.goto("/");
      const items = section(page).locator("ol > li");
      await expect(items).toHaveCount(expected.length);

      const result = await items.evaluateAll((lis) =>
        lis.map((li, i) => {
          const n = (t: string | null) => (t ?? "").replace(/\s+/g, " ").trim();
          const num = new RegExp(`^0*${i + 1}\\.?$`);
          // A visible element showing the step number, hidden from assistive technology.
          const hiddenNumber = [...li.querySelectorAll("[aria-hidden='true']")].some(
            (e) =>
              num.test(n((e as HTMLElement).innerText)) && (e as HTMLElement).offsetParent !== null,
          );
          // Text exposed to assistive technology: text nodes outside aria-hidden subtrees.
          const exposed: string[] = [];
          const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
          for (let t = walker.nextNode(); t; t = walker.nextNode()) {
            if (t.parentElement?.closest("[aria-hidden='true']")) continue;
            exposed.push(t.textContent ?? "");
          }
          return { hiddenNumber, exposed: n(exposed.join(" ")) };
        }),
      );

      const count = (haystack: string, i: number) =>
        haystack.match(new RegExp(`(?<!\\d)0*${i}(?!\\d)`, "g"))?.length ?? 0;
      result.forEach((r, i) => {
        const s = expected[i]!;
        expect(r.hiddenNumber, `step ${i + 1} shows an aria-hidden number`).toBe(true);
        expect(r.exposed).toContain(s.title);
        expect(r.exposed).toContain(s.text);
        // Beyond the entry's own text, the number is exposed at most once.
        const extra = count(r.exposed, i + 1) - count(s.title, i + 1) - count(s.text, i + 1);
        expect(extra, `step ${i + 1} number exposed to assistive technology`).toBeLessThanOrEqual(
          1,
        );
      });
    });

    test(`no horizontal scrolling at ${width} px (AC6)`, async ({ page }) => {
      await page.goto("/");
      const el = section(page);
      await expect(el).toHaveCount(1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      expect(await el.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    });

    test(`all text in the section meets 4.5:1 at ${width} px (AC6)`, async ({ page }) => {
      await page.goto("/");
      const el = section(page);
      await expect(el).toHaveCount(1);
      expect(await lowContrastText(el)).toEqual([]);
    });
  });
}
