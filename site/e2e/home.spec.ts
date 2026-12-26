import { readEntry, text } from "../tests/content";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";

const TOKENS: Record<string, string> = {
  "--color-page": "#ffffff",
  "--color-surface": "#f7f1e8",
  "--color-text": "#2b241f",
  "--color-accent": "#89692e",
  "--color-action": "#94191b",
  "--color-link": "#7c1618",
  "--color-gold-on-photo": "#e8b84b",
  "--color-border": "#918a84",
  "--color-ivory": "#f0e7da",
};

test.describe("mobile", () => {
  test.use(mobile);

  test(
    "home page is served as German with the title of its content entry (#200 AC1)",
    { tag: "@structure" },
    async ({ page }) => {
      const response = await page.goto("/");
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", "de");
      const entry = readEntry(new URL("../src/content/pages/de/home.yaml", import.meta.url));
      await expect(page).toHaveTitle(text(entry, "title"));
    },
  );

  test("default locale has no /de/ route", { tag: "@structure" }, async ({ request }) => {
    const response = await request.get("/de/");
    expect(response.status()).toBe(404);
  });
});

for (const preset of [mobile, desktop]) {
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test("design tokens are custom properties on :root", async ({ page }) => {
      await page.goto("/");
      const actual = await page.evaluate((names) => {
        const style = getComputedStyle(document.documentElement);
        return Object.fromEntries(
          names.map((n) => [n, style.getPropertyValue(n).trim().toLowerCase()]),
        );
      }, Object.keys(TOKENS));
      expect(actual).toEqual(TOKENS);
    });

    test("fonts are self-hosted", async ({ page }) => {
      const requests: { url: string; type: string }[] = [];
      page.on("request", (r) => requests.push({ url: r.url(), type: r.resourceType() }));
      await page.goto("/", { waitUntil: "networkidle" });

      const origin = new URL(page.url()).origin;
      for (const { url, type } of requests) {
        expect(url).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
        if (type === "font") expect(new URL(url).origin).toBe(origin);
      }

      const fonts = await page.evaluate(() => {
        const style = getComputedStyle(document.documentElement);
        return {
          display: style.getPropertyValue("--font-display"),
          body: style.getPropertyValue("--font-body"),
        };
      });
      // Issue #151 AC2 replaced Bodoni Moda with Playfair Display.
      expect(fonts.display).toContain("Playfair Display");
      expect(fonts.body).toContain("Jost");
    });

    test("body font size is 17px by default", async ({ page }) => {
      await page.goto("/");
      const size = await page.evaluate(() => getComputedStyle(document.body).fontSize);
      expect(size).toBe("17px");
    });

    test("body font size follows the root font size", async ({ page }) => {
      await page.goto("/");
      const size = await page.evaluate(() => {
        document.documentElement.style.fontSize = "20px";
        return getComputedStyle(document.body).fontSize;
      });
      expect(size).toBe("21.25px");
    });
  });
}
