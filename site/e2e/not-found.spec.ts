import { tabTo } from "./support/keyboard";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";

const MISSING = "/gibt-es-nicht/";

// Structure (ADR 0009): status and heading cannot depend on engine or width.
test.describe("mobile", () => {
  test.use(mobile);

  test(
    "unknown URL answers 404 with the 404 page (AC2)",
    { tag: "@structure" },
    async ({ page }) => {
      const response = await page.goto(MISSING);
      expect(response?.status()).toBe(404);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Seite nicht gefunden");
    },
  );
});

// Rendering (ADR 0009): requests, keyboard and layout, at both presets.
for (const preset of [mobile, desktop]) {
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test("the 404 page makes no script requests (AC4)", async ({ page }) => {
      const scripts: string[] = [];
      page.on("request", (r) => {
        if (r.resourceType() === "script") scripts.push(r.url());
      });
      await page.goto(MISSING, { waitUntil: "networkidle" });
      expect(scripts).toEqual([]);
    });

    test("Tab reaches both links in order with a visible outline (AC5)", async ({ page }) => {
      await page.goto(MISSING);
      const home = page.getByRole("link", { name: "Zur Startseite" });
      const form = page.getByRole("link", { name: "Zum Anfrageformular" });
      await tabTo(page, home);
      await expect(home).toBeFocused();
      const outline = await home.evaluate((el) => {
        const s = getComputedStyle(el);
        return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
      });
      expect(outline.style).not.toBe("none");
      expect(outline.width).toBeGreaterThan(0);
      await page.keyboard.press("Tab");
      await expect(form).toBeFocused();
      const outline2 = await form.evaluate((el) => {
        const s = getComputedStyle(el);
        return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
      });
      expect(outline2.style).not.toBe("none");
      expect(outline2.width).toBeGreaterThan(0);
    });

    test("layout and tokens (AC6)", async ({ page }) => {
      await page.goto(MISSING);
      const r = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement);
        const probe = (prop: string, value: string) => {
          const el = document.createElement("span");
          el.style.setProperty(prop, value);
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
        const h1 = document.querySelector("h1")!;
        const link = document.querySelector("a")!;
        const p = document.querySelector("p")!;
        const cs = (e: Element) => getComputedStyle(e);
        return {
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          displayRaw: root.getPropertyValue("--font-display").trim(),
          display: fontProbe("--font-display"),
          body: fontProbe("--font-body"),
          h1Font: cs(h1).fontFamily,
          pFont: cs(p).fontFamily,
          linkFont: cs(link).fontFamily,
          text: probe("color", root.getPropertyValue("--color-text").trim()),
          page: probe("background-color", root.getPropertyValue("--color-page").trim()),
          link: probe("color", root.getPropertyValue("--color-link").trim()),
          pColor: cs(p).color,
          bodyBg: cs(document.body).backgroundColor,
          h1Color: cs(h1).color,
          linkColor: cs(link).color,
          underline: cs(link).textDecorationLine,
        };
      });
      expect(r.overflow).toBeLessThanOrEqual(0);
      expect(r.displayRaw).not.toBe("");
      expect(r.h1Font).toBe(r.display);
      expect(r.pFont).toBe(r.body);
      expect(r.linkFont).toBe(r.body);
      expect(r.h1Color).toBe(r.text);
      expect(r.pColor).toBe(r.text);
      expect(r.bodyBg).toBe(r.page);
      expect(r.linkColor).toBe(r.link);
      expect(r.underline).toContain("underline");
    });
  });
}
