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
  focus?: string;
  website?: string;
}

function members(): Member[] {
  const list = readEntry(ENTRY_URL)["members"] as Record<string, unknown>[];
  return list.map((m) => ({
    name: String(m["name"]).trim(),
    role: String(m["role"]).trim(),
    ...(m["focus"] ? { focus: String(m["focus"]).trim() } : {}),
    ...(m["website"] ? { website: String(m["website"]).trim() } : {}),
  }));
}

function newTab(): string {
  const t = (ui.de as unknown as { ensemble?: { newTab?: string } }).ensemble?.newTab;
  if (!t) throw new Error("ui.de.ensemble.newTab is missing");
  return t;
}

const section = (page: Page): Locator => page.locator("main section#ensemble");

interface TextBox {
  /** Normalised text of the innermost element that holds the value. */
  text: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface ItemParts {
  name: TextBox | null;
  role: TextBox | null;
  focus: TextBox | null;
  /** Document order of name, role and focus holds. */
  ordered: boolean;
  /** Item text without name, role, focus and the new-tab hint. */
  rest: string;
}

/**
 * Finds the innermost element of a list item that holds each value and
 * measures where its text starts and ends (line boxes). Locates
 * by text, not by class, so the markup stays free.
 */
async function parts(item: Locator, m: Member, hint: string): Promise<ItemParts> {
  return item.evaluate(
    (li, { name, role, focus, hint }) => {
      const norm = (t: string | null) => (t ?? "").replace(/\s+/g, " ").trim();
      const find = (value: string): Element | null => {
        let hit: Element | null = norm(li.textContent).includes(value) ? li : null;
        for (;;) {
          const next: Element | undefined = hit
            ? [...hit.children].find((c) => norm(c.textContent).includes(value))
            : undefined;
          if (!next) return hit;
          hit = next;
        }
      };
      const box = (el: Element | null) => {
        if (!el) return null;
        // Line boxes of the visible text; text in a visually hidden element
        // (e.g. a new-tab hint clipped to 1 px) does not count.
        const visible = (t: Node) => {
          const r = t.parentElement?.getBoundingClientRect();
          return !!r && r.width > 1 && r.height > 1;
        };
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const rects: DOMRect[] = [];
        for (let t = walker.nextNode(); t; t = walker.nextNode()) {
          if (!norm(t.textContent) || !visible(t)) continue;
          const range = document.createRange();
          range.selectNodeContents(t);
          rects.push(...[...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0));
        }
        if (rects.length === 0) return null;
        return {
          text: norm(el.textContent),
          left: rects[0]!.left,
          right: Math.max(...rects.map((r) => r.right)),
          top: rects[0]!.top,
          bottom: rects[rects.length - 1]!.bottom,
        };
      };
      const n = find(name);
      const r = find(role);
      const f = focus ? find(focus) : null;
      const before = (a: Element | null, b: Element | null) =>
        !!a &&
        !!b &&
        a !== b &&
        !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      let rest = norm(li.textContent);
      for (const v of [name, role, focus ?? "", hint]) if (v) rest = rest.replace(v, " ");
      return {
        name: box(n),
        role: box(r),
        focus: box(f),
        ordered: before(n, r) && (!focus || before(r, f)),
        rest: norm(rest),
      };
    },
    { name: m.name, role: m.role, focus: m.focus ?? null, hint },
  );
}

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
    "each member is a list item in entry order with name, role and, if the entry has one, focus (#163 AC1)",
    { tag: "@structure" },
    async ({ page }) => {
      const expected = members();
      await page.goto("/");
      const items = section(page).getByRole("listitem");
      await expect(items).toHaveCount(expected.length);
      for (const [i, m] of expected.entries()) {
        const p = await parts(items.nth(i), m, newTab());
        expect(p.name, m.name).not.toBeNull();
        // The role stands on its own: its element holds the role and nothing else.
        expect(p.role?.text, m.name).toBe(m.role);
        if (m.focus) expect(p.focus?.text, m.name).toBe(m.focus);
        expect(p.ordered, `${m.name}: name, role, focus in this order`).toBe(true);
        // Nothing else is rendered: no focus element where the entry has none.
        expect(p.rest, m.name).not.toMatch(/[\p{L}\p{N}]/u);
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

  test("at 390 px each role sits to the right of the name, all at one position (#194 AC1)", async ({
    page,
  }) => {
    const expected = members();
    await page.goto("/");
    const items = section(page).getByRole("listitem");
    await expect(items).toHaveCount(expected.length);
    const lefts: number[] = [];
    for (const [i, m] of expected.entries()) {
      const p = await parts(items.nth(i), m, newTab());
      expect(p.name && p.role, m.name).toBeTruthy();
      // Beside the name: starts after its text and shares its height.
      expect(p.role!.left, m.name).toBeGreaterThanOrEqual(p.name!.right);
      expect(p.role!.top, m.name).toBeLessThan(p.name!.bottom);
      expect(p.role!.bottom, m.name).toBeGreaterThan(p.name!.top);
      lefts.push(p.role!.left);
    }
    expect(Math.max(...lefts) - Math.min(...lefts), lefts.join(", ")).toBeLessThanOrEqual(1);
  });

  test("at 320 px each member's role starts below the name, without horizontal scrolling (#194 AC2)", async ({
    page,
  }) => {
    // 320 px, the narrowest supported width, is not covered by the presets.
    await page.setViewportSize({ width: 320, height: 844 });
    const expected = members();
    await page.goto("/");
    const items = section(page).getByRole("listitem");
    await expect(items).toHaveCount(expected.length);
    for (const [i, m] of expected.entries()) {
      const p = await parts(items.nth(i), m, newTab());
      expect(p.role, m.name).not.toBeNull();
      expect(p.role!.top, m.name).toBeGreaterThanOrEqual(p.name!.bottom - 1);
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("the section loads no client JavaScript (AC6)", { tag: "@structure" }, async ({ page }) => {
    await page.goto("/");
    await expectNoScriptIn(section(page));
  });
});

test.describe("desktop", () => {
  test.use(desktop);

  test("within each column the roles of all members start at the same position (#163 AC2)", async ({
    page,
  }) => {
    const expected = members();
    await page.goto("/");
    const items = section(page).getByRole("listitem");
    await expect(items).toHaveCount(expected.length);
    const measured: { name: string; column: number; role: number }[] = [];
    for (const [i, m] of expected.entries()) {
      const p = await parts(items.nth(i), m, newTab());
      expect(p.name && p.role, m.name).toBeTruthy();
      measured.push({ name: m.name, column: p.name!.left, role: p.role!.left });
    }
    // A visual column is the set of members whose names start at the same x.
    const columns: (typeof measured)[] = [];
    for (const entry of measured) {
      const col = columns.find((c) => Math.abs(c[0]!.column - entry.column) <= 1);
      if (col) col.push(entry);
      else columns.push([entry]);
    }
    expect(columns.length, "at least one column holds two members").toBeLessThan(measured.length);
    for (const col of columns) {
      const lefts = col.map((e) => e.role);
      const spread = Math.max(...lefts) - Math.min(...lefts);
      expect(spread, col.map((e) => `${e.name}: ${e.role}`).join(", ")).toBeLessThanOrEqual(1);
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
