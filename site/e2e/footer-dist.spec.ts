import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { ui } from "../src/i18n/ui";

const t = ui.de.header;
const dist = (file: string) => resolve(import.meta.dirname, "../dist", file);
const read = (file: string) => readFileSync(dist(file), "utf8");
const FILES = ["index.html", "impressum/index.html", "datenschutz/index.html", "404.html"];

test.describe("legal pages are built (AC2)", () => {
  for (const file of ["impressum/index.html", "datenschutz/index.html"]) {
    test(`dist/${file} exists with one h1 and a title`, () => {
      expect(existsSync(dist(file))).toBe(true);
      const html = read(file);
      expect(html.match(/<h1[\s>]/g) ?? []).toHaveLength(1);
      expect(html).toMatch(/<title>\s*\S[\s\S]*?<\/title>/);
    });
  }
});

for (const file of FILES) {
  test.describe(`dist/${file} footer`, () => {
    test("one footer after main with its own labelled nav and the legal links (AC1)", () => {
      const html = read(file);
      const afterMain = html.slice(html.lastIndexOf("</main>"));
      expect(html).toContain("</main>");
      const footers = afterMain.match(/<footer[\s>]/g) ?? [];
      expect(footers).toHaveLength(1);
      const footer = afterMain.match(/<footer[\s\S]*?<\/footer>/)![0];
      const navs = footer.match(/<nav[^>]*>/g) ?? [];
      expect(navs.length).toBeGreaterThan(0);
      for (const nav of navs) {
        expect(nav).toMatch(/aria-label(ledby)?="[^"]+"/);
        expect(nav).not.toContain(`aria-label="${t.navLabel}"`);
      }
      const hrefs = [...footer.matchAll(/<a[^>]*\bhref="([^"]*)"/g)].map((m) => m[1]);
      expect(hrefs).toContain("/impressum/");
      expect(hrefs).toContain("/datenschutz/");
      expect(hrefs.some((h) => h!.startsWith("/#"))).toBe(true);
    });
  });
}
