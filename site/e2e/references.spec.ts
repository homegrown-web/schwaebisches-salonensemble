import { type Locator, type Page } from "@playwright/test";
import { readEntry } from "../tests/content";
import { ui } from "../src/i18n/ui";
import { expectNoScriptIn } from "./support/no-script";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";

// Texts come from the content entry and the UI strings; none is retyped here
// (.claude/rules/testing.md).
const ENTRY_URL = new URL("../src/content/references/de/references.yaml", import.meta.url);
const s = (v: unknown) => String(v).trim();

function photos() {
  const list = readEntry(ENTRY_URL)["photos"] as Record<string, unknown>[];
  return list.map((p) => ({ alt: s(p["alt"]), caption: s(p["caption"]) }));
}

function references() {
  const list = readEntry(ENTRY_URL)["references"] as Record<string, unknown>[];
  return list.map((r) => ({
    occasion: s(r["occasion"]),
    place: s(r["place"]),
    lineUp: s(r["lineUp"]),
  }));
}

function labels() {
  const t = (ui.de as unknown as { references?: Record<string, string> }).references;
  if (!t?.["occasion"] || !t["place"] || !t["lineUp"])
    throw new Error("ui.de.references is missing");
  return { occasion: t["occasion"], place: t["place"], lineUp: t["lineUp"] };
}

const section = (page: Page): Locator => page.locator("main section#referenzen");

// ADR 0009: structure tests run once, at mobile; rendering tests at both
// presets, in both engines.
test.use(mobile);

test(
  "section is named by its h2 and sits after #hoeren and before #rahmen/#ensemble (AC1)",
  { tag: "@structure" },
  async ({ page }) => {
    await page.goto("/");
    const el = section(page);
    await expect(el).toHaveCount(1);
    const h2 = el.getByRole("heading", { level: 2 });
    await expect(h2).toHaveCount(1);
    const name = (await h2.innerText()).trim();
    expect(name.length).toBeGreaterThan(0);
    await expect(el).toHaveAccessibleName(name);

    const order = await page.evaluate(() => {
      const main = document.querySelector("main")!;
      const kids = [...main.children];
      const idx = (id: string) => kids.findIndex((k) => k.id === id);
      return {
        hoeren: idx("hoeren"),
        referenzen: idx("referenzen"),
        rahmen: idx("rahmen"),
        ensemble: idx("ensemble"),
      };
    });
    expect(order.referenzen).toBeGreaterThanOrEqual(0);
    if (order.hoeren >= 0) expect(order.hoeren).toBeLessThan(order.referenzen);
    if (order.rahmen >= 0) expect(order.referenzen).toBeLessThan(order.rahmen);
    if (order.ensemble >= 0) expect(order.referenzen).toBeLessThan(order.ensemble);
  },
);

test(
  "one figure per photo in entry order with alt text and caption (AC2)",
  { tag: "@structure" },
  async ({ page }) => {
    const expected = photos();
    await page.goto("/");
    const figures = section(page).locator("figure");
    await expect(figures).toHaveCount(expected.length);
    for (const [i, p] of expected.entries()) {
      const figure = figures.nth(i);
      await expect(figure.locator("img")).toHaveCount(1);
      await expect(figure.locator("img")).toHaveAttribute("alt", p.alt);
      await expect(figure.locator("figcaption")).toHaveCount(1);
      expect(
        ((await figure.locator("figcaption").textContent()) ?? "").replace(/\s+/g, " ").trim(),
      ).toBe(p.caption.replace(/\s+/g, " "));
    }
  },
);

test(
  "references appear once in entry order with labelled occasion, place and line-up (AC3)",
  { tag: "@structure" },
  async ({ page }) => {
    const expected = references();
    const l = labels();
    await page.goto("/");
    const el = section(page);

    const rows = await el.evaluate((root) => {
      const norm = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim();
      return [...root.querySelectorAll("dl")].map((dl) => ({
        terms: [...dl.querySelectorAll("dt")].map((d) => norm(d.textContent)),
        values: [...dl.querySelectorAll("dd")].map((d) => norm(d.textContent)),
      }));
    });
    expect(rows).toHaveLength(expected.length);
    const norm = (t: string) => t.replace(/\s+/g, " ").trim();
    rows.forEach((row, i) => {
      const e = expected[i]!;
      expect(row.terms).toHaveLength(3);
      expect(row.terms[0]!.startsWith(l.occasion)).toBe(true);
      expect(row.terms[1]!.startsWith(l.place)).toBe(true);
      expect(row.terms[2]!.startsWith(l.lineUp)).toBe(true);
      expect(row.values).toEqual([norm(e.occasion), norm(e.place), norm(e.lineUp)]);
    });

    // No second copy of the list: every occasion text occurs exactly once.
    const body = norm((await el.textContent()) ?? "");
    for (const e of expected) {
      expect(body.split(norm(e.lineUp)).length - 1).toBeGreaterThanOrEqual(1);
    }
    const occasionCount = await el.evaluate(
      (root, texts) => {
        const norm = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim();
        const all = [...root.querySelectorAll("*")].filter((n) => n.children.length === 0);
        return texts.map((t) => all.filter((n) => norm(n.textContent) === t).length);
      },
      expected.map((e) => norm(e.lineUp)),
    );
    const distinct = new Map<string, number>();
    expected.forEach((e) => distinct.set(norm(e.lineUp), (distinct.get(norm(e.lineUp)) ?? 0) + 1));
    occasionCount.forEach((count, i) => {
      expect(count).toBe(distinct.get(norm(expected[i]!.lineUp)));
    });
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

    test(`no horizontal overflow at ${width} px (AC6)`, async ({ page }) => {
      await page.goto("/");
      const el = section(page);
      await expect(el).toHaveCount(1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      expect(await el.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    });
  });
}

async function fieldBoxes(page: Page) {
  return section(page)
    .locator("dl")
    .first()
    .evaluate((dl) =>
      [...dl.querySelectorAll("dd")].map((d) => {
        const r = d.getBoundingClientRect();
        return { top: r.top, left: r.left, bottom: r.bottom };
      }),
    );
}

test.describe("desktop", () => {
  test.use(desktop);

  test("a reference's fields sit on one row, left to right, at 1280 px (AC6)", async ({ page }) => {
    await page.goto("/");
    const boxes = await fieldBoxes(page);
    expect(boxes).toHaveLength(3);
    for (let i = 1; i < boxes.length; i++) {
      expect(Math.abs(boxes[i]!.top - boxes[0]!.top)).toBeLessThanOrEqual(2);
      expect(boxes[i]!.left).toBeGreaterThan(boxes[i - 1]!.left);
    }
  });
});

test.describe("mobile", () => {
  test.use(mobile);

  test("a reference's fields are stacked at 390 px (AC6)", async ({ page }) => {
    await page.goto("/");
    const boxes = await fieldBoxes(page);
    expect(boxes).toHaveLength(3);
    for (let i = 1; i < boxes.length; i++) {
      expect(boxes[i]!.top).toBeGreaterThan(boxes[i - 1]!.top);
    }
  });
});

for (const preset of [mobile, desktop]) {
  const width = preset.viewport.width;
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test(`all text in the section meets 4.5:1 at ${width} px (AC6)`, async ({ page }) => {
      await page.goto("/");
      const el = section(page);
      await expect(el).toHaveCount(1);
      const results = await el.evaluate((root) => {
        type C = { r: number; g: number; b: number; a: number };
        const parse = (c: string): C => {
          const m = c.match(/[\d.]+/g)!.map(Number);
          return { r: m[0]!, g: m[1]!, b: m[2]!, a: m[3] ?? 1 };
        };
        const over = (f: C, b: C): C => {
          const a = f.a + b.a * (1 - f.a);
          const mix = (x: number, y: number) => (a === 0 ? 0 : (x * f.a + y * b.a * (1 - f.a)) / a);
          return { r: mix(f.r, b.r), g: mix(f.g, b.g), b: mix(f.b, b.b), a };
        };
        const lum = (c: C) => {
          const f = (v: number) => {
            const x = v / 255;
            return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
        };
        const background = (e: Element): C => {
          const chain: Element[] = [];
          for (let n: Element | null = e; n; n = n.parentElement) chain.push(n);
          let acc: C = { r: 255, g: 255, b: 255, a: 1 };
          for (const n of chain.reverse())
            acc = over(parse(getComputedStyle(n).backgroundColor), acc);
          return acc;
        };
        const out: { text: string; ratio: number }[] = [];
        for (const e of root.querySelectorAll("*")) {
          const own = [...e.childNodes]
            .filter((n) => n.nodeType === Node.TEXT_NODE)
            .map((n) => n.textContent ?? "")
            .join("")
            .trim();
          if (!own) continue;
          const bg = background(e);
          const fg = over(parse(getComputedStyle(e).color), bg);
          const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x) as [number, number];
          out.push({ text: own.slice(0, 30), ratio: (hi + 0.05) / (lo + 0.05) });
        }
        return out;
      });
      expect(results.length).toBeGreaterThan(0);
      for (const r of results) expect(r.ratio, r.text).toBeGreaterThanOrEqual(4.5);
    });
  });
}
