import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { siteConfig } from "../src/site.config";
import { ui } from "../src/i18n/ui";
import { removeAll } from "../tests/visible-text";

const t = ui.de.header;
const read = (file: string) => readFileSync(resolve(import.meta.dirname, "../dist", file), "utf8");

for (const file of ["index.html", "404.html"]) {
  test.describe(`dist/${file} header`, () => {
    test("one header before main with one labelled nav and ordered links (AC1, AC2, AC7)", () => {
      const html = read(file);
      // Only a <header> outside <main> is a banner; a section's <header> is not.
      const outsideMain = html.replace(/<main[\s>][\s\S]*<\/main>/, "<main></main>");
      const headers = outsideMain.match(/<header[\s>]/g) ?? [];
      expect(headers).toHaveLength(1);
      expect(html.search(/<header[\s>]/)).toBeLessThan(html.search(/<main[\s>]/));
      const headerHtml = html.match(/<header[\s\S]*?<\/header>/)?.[0] ?? "";
      const navs = headerHtml.match(/<nav[^>]*>[\s\S]*?<\/nav>/g) ?? [];
      expect(navs).toHaveLength(1);
      expect(navs[0]).toContain(`aria-label="${t.navLabel}"`);
      const hrefs = [...navs[0]!.matchAll(/<a[^>]*\bhref="([^"]*)"/g)].map((m) => m[1]);
      expect(hrefs).toEqual(["/#anlaesse", "/#hoeren", "/#referenzen", "/#ensemble", "/#anfrage"]);
    });

    test("wordmark links to /#top with the site name (AC3)", () => {
      const html = read(file);
      const head = html.match(/<header[\s\S]*?<\/header>/)![0];
      const m = [...head.matchAll(/<a[^>]*\bhref="\/#top"[^>]*>([\s\S]*?)<\/a>/g)];
      expect(m.length).toBeGreaterThan(0);
      const textOf = removeAll(m[0]![1]!, /<[^>]+>/g)
        .replace(/\s+/g, " ")
        .trim();
      expect(textOf).toBe(siteConfig.name);
    });

    test("header holds the UI strings and adds no script (AC7, AC8)", () => {
      const html = read(file);
      const head = html.match(/<header[\s\S]*?<\/header>/)![0];
      expect(head).not.toMatch(/<script[\s>]/i);
      expect(html).toContain(t.skipLink);
    });
  });
}
