import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";
import { readEntry, text } from "../tests/content";
import { ui } from "../src/i18n/ui";
import { expectNoScriptIn } from "./support/no-script";

// Texts come from the content entry and the UI strings; none is retyped here
// (.claude/rules/testing.md).
const ENTRY_URL = new URL("../src/content/ensemble/de/ensemble.yaml", import.meta.url);

interface Member {
  name: string;
  role: string;
  website?: string;
}

function members(): Member[] {
  const list = readEntry(ENTRY_URL)["members"] as Record<string, unknown>[];
  return list.map((m) => ({
    name: String(m["name"]).trim(),
    role: String(m["role"]).trim(),
    ...(m["website"] ? { website: String(m["website"]).trim() } : {}),
  }));
}

function newTab(): string {
  const t = (ui.de as unknown as { ensemble?: { newTab?: string } }).ensemble?.newTab;
  if (!t) throw new Error("ui.de.ensemble.newTab is missing");
  return t;
}

const section = (page: Page): Locator => page.locator("main section#ensemble");

// ADR 0009: structure checks (@structure) run once at mobile; rendering
// checks run in both engines at the presets they check.
test.describe("mobile", () => {
  test.use(mobile);

  test(
    "section is named by its h2 and sits between #rahmen and #anfrage (AC1)",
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
        return { rahmen: idx("rahmen"), ensemble: idx("ensemble"), anfrage: idx("anfrage") };
      });
      expect(order.ensemble).toBeGreaterThanOrEqual(0);
      if (order.rahmen >= 0) expect(order.rahmen).toBeLessThan(order.ensemble);
      if (order.anfrage >= 0) expect(order.ensemble).toBeLessThan(order.anfrage);
    },
  );

  test(
    "members render as a list in entry order with name and role (AC2)",
    { tag: "@structure" },
    async ({ page }) => {
      const expected = members();
      await page.goto("/");
      const items = section(page).getByRole("listitem");
      await expect(items).toHaveCount(expected.length);
      for (const [i, m] of expected.entries()) {
        const content = ((await items.nth(i).textContent()) ?? "").replace(/\s+/g, " ");
        expect(content).toContain(m.name);
        expect(content).toContain(m.role);
        expect(content.indexOf(m.name)).toBeLessThan(content.indexOf(m.role));
      }
    },
  );

  test(
    "website links are noopener and announce a new tab; others are plain text (AC3)",
    { tag: "@structure" },
    async ({ page }) => {
      const expected = members();
      await page.goto("/");
      const items = section(page).getByRole("listitem");
      await expect(items).toHaveCount(expected.length);
      for (const [i, m] of expected.entries()) {
        const item = items.nth(i);
        if (!m.website) {
          await expect(item.getByRole("link")).toHaveCount(0);
          continue;
        }
        const link = item.getByRole("link");
        await expect(link).toHaveCount(1);
        await expect(link).toHaveAttribute("href", m.website);
        await expect(link).toHaveAttribute("rel", /noopener/);
        await expect(link).toContainText(m.name);
        if ((await link.getAttribute("target")) === "_blank") {
          await expect(link).toHaveAccessibleName(
            new RegExp(newTab().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
          );
        }
      }
    },
  );

  test(
    "group photo has the entry's alt text and is optimised; ends with a link to the enquiry (AC4)",
    { tag: "@structure" },
    async ({ page }) => {
      const alt = text(readEntry(ENTRY_URL), "imageAlt");
      await page.goto("/");
      const el = section(page);
      const img = el.getByRole("img");
      await expect(img).toHaveCount(1);
      await expect(img).toHaveAttribute("alt", alt);
      await expect(img).toHaveAttribute("src", /\/_astro\//);

      const last = el.getByRole("link").last();
      await expect(last).toHaveAttribute("href", "/#anfrage");
      expect(await last.evaluate((a) => a.tagName.toLowerCase())).toBe("a");
      await expect(el.getByRole("button")).toHaveCount(0);
      const isLast = await el.evaluate((root) => {
        const links = [...root.querySelectorAll("a")];
        return links[links.length - 1]?.getAttribute("href") === "/#anfrage";
      });
      expect(isLast).toBe(true);
    },
  );

  test("the section loads no client JavaScript (AC6)", { tag: "@structure" }, async ({ page }) => {
    await page.goto("/");
    await expectNoScriptIn(section(page));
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

      const links = el.getByRole("link");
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
