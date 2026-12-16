import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";
import { readEntry, text } from "../tests/content";
import { siteConfig } from "../src/site.config";
import { tabTo } from "./support/keyboard";
import { expectNoScriptIn } from "./support/no-script";

// Expected texts come from the content entry, which the authors change
// (ADR 0006, issue #19); the wordmark is the site name. The entry is read
// inside each test, so an unreadable entry fails the tests that need it, not
// the listing of every spec.
const ENTRY_URL = new URL("../src/content/hero/de/hero.yaml", import.meta.url);
const SITE_NAME = siteConfig.name;

function hero() {
  const entry = readEntry(ENTRY_URL);
  return {
    tagline: text(entry, "tagline"),
    heading: text(entry, "heading"),
    lead: text(entry, "lead"),
    action: text(entry, "actionLabel"),
    actionHref: text(entry, "actionHref"),
    alt: text(entry, "imageAlt"),
  };
}

// ADR 0009: structure checks run once at mobile; rendering checks at both
// presets. The check of built image sizes reads files: hero-dist.spec.ts.
test.describe("mobile", () => {
  test.use(mobile);

  test(
    "hero is the first section of main with one h1 and the texts in order (AC1)",
    { tag: "@structure" },
    async ({ page }) => {
      const { tagline: TAGLINE, heading: HEADING, lead: LEAD, action: ACTION } = hero();
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(HEADING);

      const first = page.locator("main > section").first();
      await expect(first).toHaveAttribute("id", "top");
      await expect(first.getByRole("heading", { level: 1 })).toHaveText(HEADING);

      const order = await first.evaluate(
        (el, texts) => {
          const text = el.textContent ?? "";
          return texts.map((t) => text.indexOf(t));
        },
        [SITE_NAME, TAGLINE, HEADING, LEAD, ACTION],
      );
      expect(order.every((i) => i >= 0)).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    },
  );

  test(
    "action links to the entry's target with the arrow hidden from the name (AC2)",
    { tag: "@structure" },
    async ({ page }) => {
      const { action: ACTION, actionHref: ACTION_HREF } = hero();
      await page.goto("/");
      const link = page.locator("#top").getByRole("link", { name: ACTION, exact: true });
      await expect(link).toHaveCount(1);
      await expect(link).toHaveAttribute("href", ACTION_HREF);
      const arrows = await link.evaluate((el, label) => {
        const visibleText = el.textContent?.trim() ?? "";
        return {
          hasExtra: visibleText !== label,
          hiddenParts: el.querySelectorAll('[aria-hidden="true"]').length,
        };
      }, ACTION);
      // An arrow exists, and it is aria-hidden.
      expect(arrows.hasExtra).toBe(true);
      expect(arrows.hiddenParts).toBeGreaterThan(0);
    },
  );

  test("hero loads no client JavaScript (AC7)", { tag: "@structure" }, async ({ page }) => {
    await page.goto("/");
    await expectNoScriptIn(page.locator("section#top"));
  });
});

for (const preset of [mobile, desktop]) {
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test("hero photo is an eager, high-priority, same-origin modern image (AC3)", async ({
      page,
    }) => {
      const { alt: ALT } = hero();
      const images: string[] = [];
      page.on("request", (r) => {
        if (r.resourceType() === "image") images.push(r.url());
      });
      await page.goto("/", { waitUntil: "networkidle" });
      const origin = new URL(page.url()).origin;

      const img = page.locator("#top img");
      await expect(img).toHaveCount(1);
      await expect(img).toHaveAttribute("alt", ALT);
      await expect(img).toHaveAttribute("loading", "eager");
      await expect(img).toHaveAttribute("fetchpriority", "high");

      const info = await img.evaluate((el) => {
        const picture = el.closest("picture");
        const sources = picture ? [...picture.querySelectorAll("source")] : [];
        return {
          srcset: el.getAttribute("srcset") ?? "",
          src: (el as HTMLImageElement).currentSrc,
          types: sources.map((s) => s.getAttribute("type")),
          sourceSrcsets: sources.map((s) => s.getAttribute("srcset") ?? ""),
        };
      });
      const sets = [info.srcset, ...info.sourceSrcsets].filter(Boolean);
      expect(sets.length).toBeGreaterThan(0);
      for (const set of sets) expect(set).toMatch(/\d+w/);
      const modern =
        info.types.some((t) => t === "image/avif" || t === "image/webp") ||
        /\.(avif|webp)/.test(info.src);
      expect(modern).toBe(true);
      expect(new URL(info.src).origin).toBe(origin);
      expect(images.length).toBeGreaterThan(0);
      for (const url of images) expect(new URL(url).origin).toBe(origin);
    });

    test("hero layout and tokens (AC6)", async ({ page }) => {
      if (preset.viewportPreset === "mobile") {
        // A height the presets do not cover (ADR 0009): below about 686 px
        // of height, 70vh falls under the hero's 480 px floor. This keeps
        // the 659 px height of the iPhone 15 project this test ran in
        // before #98.
        await page.setViewportSize({ width: 390, height: 659 });
      }
      await page.goto("/", { waitUntil: "networkidle" });
      const r = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement);
        const probe = (prop: string, token: string) => {
          const el = document.createElement("span");
          el.style.setProperty(prop, root.getPropertyValue(token).trim());
          document.body.append(el);
          const out = getComputedStyle(el).getPropertyValue(prop);
          el.remove();
          return out;
        };
        const fontProbe = (token: string) => {
          const el = document.createElement("span");
          el.style.fontFamily = `var(${token})`;
          document.body.append(el);
          const out = getComputedStyle(el).fontFamily;
          el.remove();
          return out;
        };
        const cs = (e: Element) => getComputedStyle(e);
        const hero = document.querySelector("#top")!;
        const h1 = hero.querySelector("h1")!;
        const link = hero.querySelector("a")!;
        const img = hero.querySelector("img")!;
        // wordmark: the element containing the site name, before the tagline
        const wordmark = [...hero.querySelectorAll("*")]
          .filter((e) => e.children.length === 0 && /Salonensemble/.test(e.textContent ?? ""))
          .at(0)!;
        const lineCount = (e: Element) => {
          const range = document.createRange();
          range.selectNodeContents(e);
          const tops = new Set([...range.getClientRects()].map((x) => Math.round(x.top)));
          return tops.size;
        };
        const hr = hero.getBoundingClientRect();
        const ir = img.getBoundingClientRect();
        const hs = cs(hero);
        const pad = parseFloat(hs.paddingTop) + parseFloat(hs.paddingBottom);
        return {
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          vw: document.documentElement.clientWidth,
          heroLeft: hr.left,
          heroWidth: hr.width,
          heroHeight: hr.height,
          pad,
          imgCovers:
            ir.left <= hr.left + 1 &&
            ir.right >= hr.right - 1 &&
            ir.top <= hr.top + 1 &&
            ir.bottom >= hr.bottom - 1,
          wmFont: cs(wordmark).fontFamily,
          body: fontProbe("--font-body"),
          display: fontProbe("--font-display"),
          wmColor: cs(wordmark).color,
          gold: probe("color", "--color-gold-on-photo"),
          wmTransform: cs(wordmark).textTransform,
          wmLines: lineCount(wordmark),
          h1Font: cs(h1).fontFamily,
          h1Color: cs(h1).color,
          ivory: probe("color", "--color-ivory"),
          linkBg: cs(link).backgroundColor,
          linkColor: cs(link).color,
          action: probe("background-color", "--color-action"),
          ivoryBg: probe("color", "--color-ivory"),
        };
      });
      expect(r.overflow).toBeLessThanOrEqual(0);
      expect(r.heroLeft).toBeCloseTo(0, 0);
      expect(r.heroWidth).toBeCloseTo(r.vw, 0);
      expect(r.heroHeight).toBeGreaterThanOrEqual(480);
      expect(r.heroHeight).toBeLessThanOrEqual(720 + r.pad + 1);
      expect(r.imgCovers).toBe(true);
      expect(r.wmFont).toBe(r.body);
      expect(r.wmColor).toBe(r.gold);
      expect(r.wmTransform).toBe("uppercase");
      expect(r.wmLines).toBe(2);
      expect(r.h1Font).toBe(r.display);
      expect(r.h1Color).toBe(r.ivory);
      expect(r.linkBg).toBe(r.action);
      expect(r.linkColor).toBe(r.ivoryBg);
    });

    test("action is keyboard reachable with visible outline and 44px target (AC8)", async ({
      page,
    }) => {
      const { action: ACTION } = hero();
      await page.goto("/");
      const link = page.locator("#top").getByRole("link", { name: ACTION, exact: true });
      await tabTo(page, link);
      await expect(link).toBeFocused();
      const r = await link.evaluate((el) => {
        const s = getComputedStyle(el);
        const probe = document.createElement("span");
        probe.style.color = getComputedStyle(document.documentElement)
          .getPropertyValue("--color-accent")
          .trim();
        document.body.append(probe);
        const accent = getComputedStyle(probe).color;
        probe.remove();
        const b = el.getBoundingClientRect();
        return {
          style: s.outlineStyle,
          width: parseFloat(s.outlineWidth),
          color: s.outlineColor,
          accent,
          w: b.width,
          h: b.height,
        };
      });
      expect(r.style).not.toBe("none");
      expect(r.width).toBeGreaterThan(0);
      expect(r.color).toBe(r.accent);
      expect(r.w).toBeGreaterThanOrEqual(44);
      expect(r.h).toBeGreaterThanOrEqual(44);
    });
  });
}
