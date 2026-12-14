import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readEntry } from "../tests/content";

// Texts come from the content entry; none is retyped here
// (.claude/rules/testing.md).
const ENTRY_URL = new URL("../src/content/quotes/de/quotes.yaml", import.meta.url);

interface Quote {
  text: string;
  source: string;
  detail?: string;
}

function quotes(): Quote[] {
  const list = readEntry(ENTRY_URL)["quotes"] as Record<string, unknown>[];
  const s = (v: unknown) => String(v).trim();
  return list.map((q) => ({
    text: s(q["text"]),
    source: s(q["source"]),
    ...(q["detail"] == null ? {} : { detail: s(q["detail"]) }),
  }));
}

const section = (page: Page): Locator => page.locator("main section#stimmen");
const norm = (s: string) => s.replace(/\s+/g, " ").trim();

test("quotes section is a direct child of main, named by its h2, between occasions and enquiry (AC1)", async ({
  page,
}) => {
  await page.goto("/");
  const el = section(page);
  await expect(el).toHaveCount(1);
  expect(await el.evaluate((e) => e.tagName.toLowerCase())).toBe("section");
  expect(await el.evaluate((e) => e.parentElement?.tagName.toLowerCase())).toBe("main");

  const h2 = el.getByRole("heading", { level: 2 });
  await expect(h2).toHaveCount(1);
  const name = (await h2.innerText()).trim();
  expect(name.length).toBeGreaterThan(0);
  await expect(el).toHaveAccessibleName(name);

  const order = await page.evaluate(() => {
    const kids = [...document.querySelectorAll("main > *")];
    const idx = (sel: string) => kids.findIndex((k) => k.matches(sel));
    return { occasions: idx("#anlaesse"), quotes: idx("#stimmen"), enquiry: idx("#kurzanfrage") };
  });
  expect(order.quotes).toBeGreaterThanOrEqual(0);
  if (order.occasions >= 0) expect(order.quotes).toBeGreaterThan(order.occasions);
  if (order.enquiry >= 0) expect(order.quotes).toBeLessThan(order.enquiry);
});

test("one blockquote per quote in entry order, source and detail in its footer (AC2)", async ({
  page,
}) => {
  const expected = quotes();
  await page.goto("/");
  const blocks = section(page).locator("blockquote");
  await expect(blocks).toHaveCount(expected.length);

  const actual = await blocks.evaluateAll((nodes) =>
    nodes.map((n) => ({
      all: n.textContent ?? "",
      footer: [...n.querySelectorAll("footer")].map((f) => f.textContent ?? ""),
    })),
  );
  actual.forEach((a, i) => {
    const e = expected[i]!;
    expect(norm(a.all)).toContain(norm(e.text));
    expect(a.footer).toHaveLength(1);
    const footer = norm(a.footer[0]!);
    expect(footer).toContain(norm(e.source));
    if (e.detail) expect(footer).toContain(norm(e.detail));
    expect(norm(a.footer[0]!)).not.toContain(norm(e.text));
  });
});

for (const width of [390, 1280]) {
  test(`no horizontal overflow at ${width} px (AC5)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const el = section(page);
    await expect(el).toHaveCount(1);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(await el.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  });

  test(`no critical or serious axe findings in the section at ${width} px (AC5)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(section(page)).toHaveCount(1);
    const { violations } = await new AxeBuilder({ page })
      .include("main section#stimmen")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);
  });

  test(`all text in the section meets 4.5:1 at ${width} px (AC5)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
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
}

test("the section loads no client JavaScript (AC5)", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "script") scripts.push(r.url());
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(section(page)).toHaveCount(1);
  expect(scripts).toEqual([]);
  await expect(section(page).locator("script")).toHaveCount(0);
});
