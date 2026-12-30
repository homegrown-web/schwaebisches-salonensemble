import { type Locator, type Page } from "@playwright/test";
import { ui } from "../src/i18n/ui";
import { readEntry } from "../tests/content";
import { tabTo } from "./support/keyboard";
import { expectNoScriptIn } from "./support/no-script";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";

// Texts and ids come from the content entry; none is retyped here
// (.claude/rules/testing.md).
const ENTRY_URL = new URL("../src/content/listen/de/listen.yaml", import.meta.url);
const s = (v: unknown) => String(v).trim();
const norm = (v: string) => v.replace(/\s+/g, " ").trim();

function entry() {
  const e = readEntry(ENTRY_URL);
  const recordings = (e["recordings"] as Record<string, unknown>[]).map((r) => ({
    title: s(r["title"]),
    composer: s(r["composer"]),
  }));
  const programmesHeading = s((e["programmes"] as Record<string, unknown>)["heading"]);
  return { videoId: s(e["videoId"]), recordings, programmesHeading };
}

const section = (page: Page): Locator => page.locator("main section#hoeren");
/** The privacy link at the video, found by its name and its target together (#235). */
const privacyLink = (page: Page): Locator =>
  section(page)
    .getByRole("link", { name: ui.de.listen.privacyLink, exact: true })
    .and(page.locator('[href="/datenschutz/"]'));
const GOOGLE_HOST =
  /(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be|ytimg\.com|ggpht\.com|googlevideo\.com|google\.[a-z.]+|googleapis\.com|gstatic\.com|googleusercontent\.com|doubleclick\.net)$/i;
const isGoogle = (url: string) => {
  try {
    return GOOGLE_HOST.test(new URL(url).hostname);
  } catch {
    return false;
  }
};

test.use(mobile);

test(
  "section is in main, named by its h2, before the references (AC1)",
  { tag: "@structure" },
  async ({ page }) => {
    await page.goto("/");
    const el = section(page);
    await expect(el).toHaveCount(1);
    expect(await el.evaluate((e) => e.tagName.toLowerCase())).toBe("section");
    const h2 = el.getByRole("heading", { level: 2 });
    await expect(h2).toHaveCount(1);
    const name = (await h2.innerText()).trim();
    expect(name.length).toBeGreaterThan(0);
    await expect(el).toHaveAccessibleName(name);

    const order = await page.evaluate(() => {
      const kids = [...document.querySelectorAll("main > *")];
      const idx = (sel: string) => kids.findIndex((k) => k.matches(sel));
      return {
        listen: idx("#hoeren"),
        references: idx("#referenzen"),
      };
    });
    expect(order.listen).toBeGreaterThanOrEqual(0);
    if (order.references >= 0) expect(order.listen).toBeLessThan(order.references);
  },
);

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test(
    "the section links to the video on YouTube (AC4)",
    { tag: "@structure" },
    async ({ page }) => {
      const { videoId } = entry();
      await page.goto("/");
      const link = section(page).getByRole("link", {
        name: ui.de.listen.watchOnYouTube,
        exact: true,
      });
      await expect(link).toHaveCount(1);
      const href = (await link.getAttribute("href")) ?? "";
      const url = new URL(href);
      const ok =
        (/(^|\.)youtube\.com$/.test(url.hostname) &&
          url.pathname === "/watch" &&
          url.searchParams.get("v") === videoId) ||
        (url.hostname === "youtu.be" && url.pathname === `/${videoId}`);
      expect(ok, href).toBe(true);
    },
  );

  test("the privacy link is there next to the link to YouTube (#235 AC3)", async ({ page }) => {
    await page.goto("/");
    await expect(
      section(page).getByRole("link", { name: ui.de.listen.watchOnYouTube, exact: true }),
    ).toBeVisible();
    await expect(privacyLink(page)).toBeVisible();
  });
});

// That nothing is requested from YouTube or Google before an interaction is
// proved for the whole page by the request test below, at both widths.
test("a visible privacy link belongs to the video before any interaction (#235 AC1)", async ({
  page,
}) => {
  await page.goto("/");
  const link = privacyLink(page);
  await expect(link).toBeVisible();
  // It belongs to the video: after its button, before the audio recordings.
  const button = section(page).getByRole("button", { name: ui.de.listen.loadVideo, exact: true });
  await expect(button).toBeVisible();
  const follows = async (a: Locator, b: Locator) =>
    b.evaluate(
      (second, first) =>
        !!first && !!(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING),
      await a.elementHandle(),
    );
  expect(await follows(button, link), "after the video's button").toBe(true);
  expect(await follows(link, section(page).locator("audio").first()), "before the audio").toBe(
    true,
  );
});

test("the privacy link is still there once the video is loaded (#235 AC2)", async ({ page }) => {
  await page.route(/youtube-nocookie\.com|youtube\.com|google|ytimg/, (route) => route.abort());
  await page.goto("/");
  await section(page).getByRole("button", { name: ui.de.listen.loadVideo, exact: true }).click();
  await expect(section(page).locator("iframe")).toBeVisible();
  await expect(privacyLink(page)).toBeVisible();
});

test(
  "one item per recording in entry order, with title, composer and a lazy audio player (AC5)",
  { tag: "@structure" },
  async ({ page }) => {
    const { recordings } = entry();
    await page.goto("/");
    const audios = section(page).locator("audio");
    await expect(audios).toHaveCount(recordings.length);
    const items = await audios.evaluateAll((nodes) =>
      nodes.map((a) => {
        const item = a.closest("li, article") as HTMLElement | null;
        return {
          controls: a.hasAttribute("controls"),
          preload: a.getAttribute("preload"),
          itemText: item?.textContent ?? null,
        };
      }),
    );
    items.forEach((item, i) => {
      expect(item.controls).toBe(true);
      expect(item.preload).toBe("none");
      expect(item.itemText, `item ${i}`).not.toBeNull();
      expect(norm(item.itemText!)).toContain(norm(recordings[i]!.title));
      expect(norm(item.itemText!)).toContain(norm(recordings[i]!.composer));
      // The item belongs to this recording only.
      recordings.forEach((other, j) => {
        if (j !== i && other.title !== recordings[i]!.title)
          expect(norm(item.itemText!)).not.toContain(norm(other.title));
      });
    });
  },
);

test(
  "the listening section adds no client JavaScript beyond the click-to-load video (AC6)",
  { tag: "@structure" },
  async ({ page }) => {
    await page.goto("/");
    await expect(section(page)).toHaveCount(1);
    // Scoped to this section (other sections and the enquiry form check their own).
    // Everything in it is free of client JavaScript except the video component
    // and the programmes block, whose cards collapse on phones (#184 AC2).
    const own = section(page)
      .locator(
        ":scope > :not(:has(.click-to-load)), :scope .media > :not(.click-to-load):not(script)",
      )
      .filter({
        hasNot: page.getByRole("heading", { name: entry().programmesHeading, exact: true }),
      });
    const count = await own.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) await expectNoScriptIn(own.nth(i));
    // The audio list is plain HTML: no script of its own besides the video's.
    await expect(section(page).locator("audio script")).toHaveCount(0);
  },
);

for (const preset of [mobile, desktop]) {
  const width = preset.viewport.width;
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test("before any interaction nothing is requested from YouTube or Google (AC2)", async ({
      page,
    }) => {
      const requested: string[] = [];
      page.on("request", (r) => {
        if (isGoogle(r.url())) requested.push(r.url());
      });
      await page.goto("/", { waitUntil: "load" });
      await expect(section(page)).toHaveCount(1);
      expect(requested).toEqual([]);

      const dom = await page.evaluate(() =>
        [
          ...document.querySelectorAll("iframe, script[src], img[src], link[href], source[src]"),
        ].map((e) => ({
          tag: e.tagName.toLowerCase(),
          url: e.getAttribute("src") ?? e.getAttribute("href") ?? "",
        })),
      );
      expect(dom.filter((d) => d.tag === "iframe")).toEqual([]);
      expect(dom.filter((d) => d.url.startsWith("http") && isGoogleHost(d.url))).toEqual([]);

      function isGoogleHost(u: string) {
        return /youtube|youtu\.be|ytimg|ggpht|google|gstatic/i.test(new URL(u).hostname);
      }
    });

    test("a button offers to load the video and connect to YouTube (AC2)", async ({ page }) => {
      await page.goto("/");
      const button = section(page).getByRole("button", {
        name: ui.de.listen.loadVideo,
        exact: true,
      });
      await expect(button).toHaveCount(1);
      await expect(button).toBeVisible();
    });

    test("activating the button replaces it with a youtube-nocookie iframe that is titled and focused (AC3)", async ({
      page,
    }) => {
      await page.route(/youtube-nocookie\.com|youtube\.com|google|ytimg/, (route) => route.abort());
      const { videoId } = entry();
      await page.goto("/");
      const button = section(page).getByRole("button", {
        name: ui.de.listen.loadVideo,
        exact: true,
      });
      await button.click();

      const frame = section(page).locator("iframe");
      await expect(frame).toHaveCount(1);
      const src = (await frame.getAttribute("src")) ?? "";
      const url = new URL(src);
      expect(url.protocol).toBe("https:");
      expect(url.hostname).toBe("www.youtube-nocookie.com");
      expect(url.pathname).toBe(`/embed/${videoId}`);
      const title = (await frame.getAttribute("title")) ?? "";
      expect(title.trim().length).toBeGreaterThan(0);
      await expect(frame).toBeFocused();
      await expect(
        section(page).getByRole("button", { name: ui.de.listen.loadVideo, exact: true }),
      ).toHaveCount(0);
    });

    test("the button works from the keyboard (AC3)", async ({ page }) => {
      await page.route(/youtube-nocookie\.com|youtube\.com|google|ytimg/, (route) => route.abort());
      await page.goto("/");
      const button = section(page).getByRole("button", {
        name: ui.de.listen.loadVideo,
        exact: true,
      });
      await button.focus();
      await page.keyboard.press("Enter");
      await expect(section(page).locator("iframe")).toBeFocused();
    });

    test("the privacy link is at least 24 px high, reached with Tab and seen when focused (#235 AC4)", async ({
      page,
    }) => {
      await page.goto("/");
      const link = privacyLink(page);
      await expect(link).toBeVisible();
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(24);

      await section(page)
        .getByRole("button", { name: ui.de.listen.loadVideo, exact: true })
        .focus();
      await tabTo(page, link);
      const outline = await link.evaluate((el) => {
        const s = getComputedStyle(el);
        return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
      });
      expect(outline.style).not.toBe("none");
      expect(outline.width).toBeGreaterThan(0);
      // Seen: in the viewport and not under the header or the enquiry bar.
      await expect(link).toBeInViewport({ ratio: 1 });
      await expect
        .poll(() =>
          link.evaluate((el) => {
            const b = el.getClientRects()[0]!;
            const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
            return !!hit && el.contains(hit);
          }),
        )
        .toBe(true);
    });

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
