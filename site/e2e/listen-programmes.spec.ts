import { type Page } from "@playwright/test";
import { readEntry } from "../tests/content";
import { expectNoScriptIn } from "./support/no-script";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";

// Texts come from the content entry; none is retyped here.
const ENTRY_URL = new URL("../src/content/listen/de/listen.yaml", import.meta.url);
const s = (v: unknown) => String(v).replace(/\s+/g, " ").trim();
type Rec = Record<string, unknown>;

function entry() {
  const e = readEntry(ENTRY_URL);
  const p = e["programmes"] as Rec;
  return {
    heading: s(p["heading"]),
    recordings: (e["recordings"] as Rec[]).map((r) => s(r["title"])),
    items: (p["items"] as Rec[]).map((i) => ({
      title: s(i["title"]),
      description: s(i["description"]),
      closing: s(i["closing"]),
      works: (i["works"] as Rec[]).map((w) => ({
        title: s(w["title"]),
        composer: s(w["composer"]),
      })),
    })),
  };
}

// The width comes from the preset (ADR 0009); the structure tests ran at
// 1280 px before, so they keep the desktop preset.
const goto = async (page: Page) => {
  await page.goto("/");
};
const section = (page: Page) => page.locator("main section#hoeren");
const groupHeading = (page: Page) =>
  section(page).getByRole("heading", { level: 3, name: entry().heading, exact: true });

/**
 * Finds each programme's item element: the largest ancestor of its title
 * heading that holds no other programme's title heading.
 */
async function itemsInfo(page: Page) {
  const e = entry();
  return page.evaluate(
    (titles) => {
      const norm = (t: string | null) => (t ?? "").replace(/\s+/g, " ").trim();
      const sec = document.querySelector("main section#hoeren")!;
      const heads = titles.map((t) =>
        [...sec.querySelectorAll("h1,h2,h3,h4,h5,h6")].find((h) => norm(h.textContent) === t),
      );
      return heads.map((h, i) => {
        if (!h) return null;
        let item: Element = h;
        while (item.parentElement && item.parentElement !== sec) {
          const up = item.parentElement;
          if (heads.some((o, j) => j !== i && o && up.contains(o))) break;
          item = up;
        }
        const r = item.getBoundingClientRect();
        const lists = [...item.querySelectorAll("ul,ol")].map((l) =>
          [...l.querySelectorAll("li")].map((li) => norm(li.textContent)),
        );
        return {
          level: Number(h.tagName.slice(1)),
          text: norm(item.textContent),
          lists,
          left: r.left,
          top: r.top,
          headLeft: h.getBoundingClientRect().left,
        };
      });
    },
    e.items.map((i) => i.title),
  );
}

// ADR 0009: structure tests run once, at desktop (their width before); rendering
// tests at the width they check, in both engines.
test.use(desktop);

test(
  "group heading is a level-3 heading after the recordings (AC1)",
  { tag: "@structure" },
  async ({ page }) => {
    await goto(page);
    await expect(groupHeading(page)).toHaveCount(1);
    const e = entry();
    const after = await page.evaluate(
      ({ heading }) => {
        const sec = document.querySelector("main section#hoeren")!;
        const h = [...sec.querySelectorAll("h3")].find(
          (x) => (x.textContent ?? "").replace(/\s+/g, " ").trim() === heading,
        )!;
        const rec = [...sec.querySelectorAll("audio")].pop()!;
        return Boolean(rec.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING);
      },
      { heading: e.heading },
    );
    expect(after).toBe(true);
  },
);

test(
  "one item per programme in entry order, each with heading, description, works and closing (AC1)",
  { tag: "@structure" },
  async ({ page }) => {
    await goto(page);
    const e = entry();
    const info = await itemsInfo(page);
    expect(info).toHaveLength(e.items.length);
    info.forEach((it, i) => {
      const want = e.items[i]!;
      expect(it, `programme ${i + 1} found by its heading`).not.toBeNull();
      expect(it!.level).toBeGreaterThan(3);
      expect(it!.text).toContain(want.description);
      expect(it!.text).toContain(want.closing);
      const list = it!.lists.find((l) => l.length === want.works.length);
      expect(list, "a list with one entry per work").toBeDefined();
      want.works.forEach((w, k) => {
        expect(list![k]).toContain(w.title);
        expect(list![k]).toContain(w.composer);
      });
      // description, works, closing in this order inside the item
      const pos = [want.description, want.works[0]!.title, want.closing].map((t) =>
        it!.text.indexOf(t),
      );
      expect(pos[0]).toBeLessThan(pos[1]!);
      expect(pos[1]).toBeLessThan(pos[2]!);
    });
    for (let i = 1; i < info.length; i++) {
      expect(info[i]!.top).toBeGreaterThan(info[i - 1]!.top - 1);
    }
  },
);

test(
  "programme block loads no client JavaScript (AC4)",
  { tag: "@structure" },
  async ({ page }) => {
    await goto(page);
    const h = groupHeading(page);
    await expect(h).toHaveCount(1);
    // The heading's parent holds the group; it must not carry script or islands.
    await expectNoScriptIn(h.locator(".."));
  },
);

test.describe("mobile", () => {
  test.use(mobile);

  test("programmes stack in one column at 390 px (AC4)", async ({ page }) => {
    await goto(page);
    const info = (await itemsInfo(page)).filter((i) => i !== null);
    expect(info.length).toBeGreaterThan(1);
    for (let i = 1; i < info.length; i++) {
      expect(Math.abs(info[i]!.left - info[0]!.left)).toBeLessThanOrEqual(1);
      expect(info[i]!.top).toBeGreaterThan(info[i - 1]!.top);
    }
  });
});

for (const preset of [mobile, desktop]) {
  const width = preset.viewport.width;
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test(`no horizontal scrolling at ${width} px (AC4)`, async ({ page }) => {
      await goto(page);
      await expect(groupHeading(page)).toHaveCount(1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const inner = await section(page).evaluate((e) => e.scrollWidth - e.clientWidth);
      expect(inner).toBeLessThanOrEqual(0);
    });

    test(`programme text has contrast of 4.5:1 or more at ${width} px (AC4)`, async ({ page }) => {
      await goto(page);
      await expect(groupHeading(page)).toHaveCount(1);
      const e = entry();
      const low = await page.evaluate(
        ({ heading, closing }) => {
          type C = { r: number; g: number; b: number; a: number };
          const norm = (t: string | null) => (t ?? "").replace(/\s+/g, " ").trim();
          const parse = (c: string): C => {
            const m = c.match(/[\d.]+/g)!.map(Number);
            return { r: m[0]!, g: m[1]!, b: m[2]!, a: m[3] ?? 1 };
          };
          const over = (f: C, b: C): C => {
            const a = f.a + b.a * (1 - f.a);
            const mix = (x: number, y: number) =>
              a === 0 ? 0 : (x * f.a + y * b.a * (1 - f.a)) / a;
            return { r: mix(f.r, b.r), g: mix(f.g, b.g), b: mix(f.b, b.b), a };
          };
          const lum = (c: C) => {
            const ch = [c.r, c.g, c.b].map((v) => {
              const x = v / 255;
              return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
          };
          const bg = (el: Element): C => {
            const stack: C[] = [];
            for (let n: Element | null = el; n; n = n.parentElement) {
              stack.push(parse(getComputedStyle(n).backgroundColor));
            }
            return stack.reduceRight((acc, c) => over(c, acc), {
              r: 255,
              g: 255,
              b: 255,
              a: 1,
            } as C);
          };
          const sec = document.querySelector("main section#hoeren")!;
          const h = [...sec.querySelectorAll("h3")].find((x) => norm(x.textContent) === heading)!;
          const last = [...sec.querySelectorAll("*")]
            .filter((x) => norm(x.textContent).includes(closing))
            .pop()!;
          let region: Element = h.parentElement!;
          while (!region.contains(last) && region.parentElement) region = region.parentElement;
          const bad: string[] = [];
          for (const el of [h, ...region.querySelectorAll("*")]) {
            const own = [...el.childNodes].some(
              (n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 0,
            );
            if (!own) continue;
            const cs = getComputedStyle(el);
            const fg = over(parse(cs.color), bg(el));
            const l1 = lum(fg);
            const l2 = lum(bg(el));
            const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
            if (ratio < 4.5) bad.push(`${el.tagName} ${ratio.toFixed(2)}`);
          }
          return bad;
        },
        { heading: e.heading, closing: e.items[e.items.length - 1]!.closing },
      );
      expect(low).toEqual([]);
    });
  });
}
