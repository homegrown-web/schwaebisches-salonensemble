import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";
import { readEntry } from "../tests/content";
import { ui } from "../src/i18n/ui";
import { expectNoScriptIn } from "./support/no-script";

// Texts come from the content entry and the UI strings; none is retyped here
// (.claude/rules/testing.md).
const ENTRY_URL = new URL("../src/content/occasions/de/occasions.yaml", import.meta.url);

interface Occasion {
  slug: string;
  kind: string;
  title: string;
  description: string;
  lineUp: string;
  duration: string;
}

const str = (v: unknown) => String(v).trim();
const norm = (v: string) => v.replace(/\s+/g, " ").trim();

function occasions(): Occasion[] {
  const list = readEntry(ENTRY_URL)["occasions"] as Record<string, unknown>[];
  return list.map((o) => ({
    slug: str(o["slug"]),
    kind: str(o["kind"]),
    title: str(o["title"]),
    description: str(o["description"]),
    lineUp: str(o["lineUp"]),
    duration: str(o["duration"]),
  }));
}

function anyOccasion() {
  const a = readEntry(ENTRY_URL)["anyOccasion"] as Record<string, unknown> | undefined;
  if (!a) throw new Error("the occasions entry has no anyOccasion");
  return {
    kind: str(a["kind"]),
    title: str(a["title"]),
    description: str(a["description"]),
    action: str(a["action"]),
  };
}

function terms() {
  const t = (ui.de as unknown as { occasions?: Record<string, string> }).occasions;
  if (!t?.["lineUp"] || !t["duration"]) throw new Error("ui.de.occasions is missing");
  return { lineUp: t["lineUp"], duration: t["duration"] };
}

function bandHeading() {
  const h = (ui.de as unknown as { factBand?: { heading?: string } }).factBand?.heading;
  if (!h) throw new Error("ui.de.factBand.heading is missing");
  return h;
}

const section = (page: Page): Locator => page.locator("main section#anlaesse");

test.describe("mobile", () => {
  test.use(mobile);

  test(
    "occasions section follows the fact band and is named by its h2 (AC1)",
    { tag: "@structure" },
    async ({ page }) => {
      await page.goto("/");
      const band = page.getByRole("region", { name: bandHeading(), exact: true });
      const next = band.locator("xpath=following-sibling::*[1]");
      await expect(next).toHaveAttribute("id", "anlaesse");
      expect(await next.evaluate((e) => e.tagName.toLowerCase())).toBe("section");
      expect(await next.evaluate((e) => e.parentElement?.tagName.toLowerCase())).toBe("main");

      const el = section(page);
      await expect(el).toHaveCount(1);
      const h2 = el.getByRole("heading", { level: 2 });
      await expect(h2).toHaveCount(1);
      const name = (await h2.innerText()).trim();
      expect(name.length).toBeGreaterThan(0);
      await expect(el).toHaveAccessibleName(name);
    },
  );

  test(
    "one card per example occasion in entry order with kind, title, description, line-up and duration, and no fee (#157 AC1)",
    { tag: "@structure" },
    async ({ page }) => {
      const expected = occasions();
      const t = terms();
      await page.goto("/");
      const items = section(page).getByRole("listitem");
      await expect(items).toHaveCount(expected.length + 1);

      const actual = await items.evaluateAll((nodes) =>
        nodes.map((n) => ({
          text: n.textContent ?? "",
          h3: [...n.querySelectorAll("h3")].map((h) => h.textContent?.trim()),
          terms: [...n.querySelectorAll("dl dt")].map((d) => d.textContent?.trim() ?? ""),
          values: [...n.querySelectorAll("dl dd")].map((d) => d.textContent?.trim() ?? ""),
        })),
      );
      expected.forEach((e, i) => {
        const a = actual[i]!;
        expect(a.h3, e.slug).toEqual([e.title]);
        expect(norm(a.text), e.slug).toContain(norm(e.kind));
        expect(norm(a.text), e.slug).toContain(norm(e.description));
        expect(a.terms, e.slug).toHaveLength(2);
        expect(a.terms[0]!.startsWith(t.lineUp), e.slug).toBe(true);
        expect(a.terms[1]!.startsWith(t.duration), e.slug).toBe(true);
        expect(a.values, e.slug).toEqual([e.lineUp, e.duration]);
      });
    },
  );

  test(
    "after the example cards one card from the entry invites any occasion; its link opens the form with no occasion preselected (#157 AC2)",
    { tag: "@structure" },
    async ({ page }) => {
      const count = occasions().length;
      const any = anyOccasion();
      await page.goto("/");
      const items = section(page).getByRole("listitem");
      await expect(items).toHaveCount(count + 1);
      const card = items.nth(count);
      await expect(card.getByRole("heading", { level: 3 })).toHaveText(any.title);
      const text = norm((await card.textContent()) ?? "");
      expect(text).toContain(norm(any.kind));
      expect(text).toContain(norm(any.description));

      await expect(card.getByRole("button")).toHaveCount(0);
      const link = card.getByRole("link");
      await expect(link).toHaveCount(1);
      await expect(link).toHaveAccessibleName(any.action);
      const href = new URL((await link.getAttribute("href")) ?? "", page.url());
      expect(href.pathname).toBe("/");
      expect(href.hash).toBe("#anfrage");
      expect(href.searchParams.has("anlass")).toBe(false);

      await link.click();
      await expect(page).toHaveURL(/#anfrage$/);
      const radios = page.locator('main section#anfrage input[type="radio"][name="occasion"]');
      expect(await radios.count()).toBeGreaterThan(0);
      await expect(page.locator('main section#anfrage input[name="occasion"]:checked')).toHaveCount(
        0,
      );
    },
  );

  test(
    "each example card ends in a distinct plain link to the enquiry with its slug (AC3, #157 AC3)",
    { tag: "@structure" },
    async ({ page }) => {
      const expected = occasions();
      await page.goto("/");
      const items = section(page).getByRole("listitem");
      // The examples come first; the card for any occasion follows (#157 AC2).
      await expect(items).toHaveCount(expected.length + 1);
      const names: string[] = [];
      for (const [i, e] of expected.entries()) {
        const item = items.nth(i);
        await expect(item.getByRole("button")).toHaveCount(0);
        const link = item.getByRole("link");
        await expect(link).toHaveCount(1);
        await expect(link).toHaveAttribute("href", `/?anlass=${e.slug}#anfrage`);
        const last = await item.evaluate((li) => {
          const a = li.querySelector("a");
          return !!a && li.lastElementChild !== null && li.lastElementChild.contains(a);
        });
        expect(last).toBe(true);
        const name = await link.evaluate((a) => (a.textContent ?? "").trim());
        names.push(name);
      }
      expect(new Set(names).size).toBe(names.length);
      for (const [i, n] of names.entries()) {
        await expect(items.nth(i).getByRole("link", { name: n, exact: true })).toHaveCount(1);
      }
    },
  );

  test("the section loads no client JavaScript (AC6)", { tag: "@structure" }, async ({ page }) => {
    await page.goto("/");
    await expectNoScriptIn(section(page));
  });

  test("cards stack in one column at 390 px (AC6)", async ({ page }) => {
    await page.goto("/");
    const items = section(page).getByRole("listitem");
    const boxes = await items.evaluateAll((nodes) =>
      nodes.map((n) => {
        const r = n.getBoundingClientRect();
        return { left: r.left, top: r.top, bottom: r.bottom };
      }),
    );
    expect(boxes.length).toBeGreaterThan(1);
    for (let i = 1; i < boxes.length; i++) {
      expect(Math.abs(boxes[i]!.left - boxes[0]!.left)).toBeLessThanOrEqual(1);
      expect(boxes[i]!.top).toBeGreaterThanOrEqual(boxes[i - 1]!.bottom - 1);
    }
  });
});

for (const [preset, width] of [
  [mobile, 390],
  [desktop, 1280],
] as const) {
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test(`no horizontal overflow at ${width} px, link targets >= 44 px (AC6)`, async ({ page }) => {
      await page.goto("/");
      const el = section(page);
      await expect(el).toHaveCount(1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const inner = await el.evaluate((e) => e.scrollWidth - e.clientWidth);
      expect(inner).toBeLessThanOrEqual(0);

      const links = el.getByRole("listitem").getByRole("link");
      const n = await links.count();
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) {
        const box = await links.nth(i).boundingBox();
        expect(box!.width).toBeGreaterThanOrEqual(44);
        expect(box!.height).toBeGreaterThanOrEqual(44);
      }
    });
  });
}

for (const [preset, width] of [
  [mobile, 390],
  [desktop, 1280],
] as const) {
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
            const s = v / 255;
            return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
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
