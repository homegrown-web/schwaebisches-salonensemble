import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { siteConfig } from "../src/site.config";
import { enquiryPages } from "../worker/enquiry-config";

const dist = (file: string) => resolve(import.meta.dirname, "../dist", file);
const fileOf = (urlPath: string) => `${urlPath.replace(/^\/|\/$/g, "")}/index.html`;

for (const kind of ["success", "error"] as const) {
  test.describe(`${kind} page of the enquiry (AC3)`, () => {
    const urlPath = () => enquiryPages(siteConfig.defaultLocale)[kind];
    const html = () => readFileSync(dist(fileOf(urlPath())), "utf8");

    test("exists at the path the endpoint redirects to (AC3)", () => {
      expect(existsSync(dist(fileOf(urlPath())))).toBe(true);
    });

    test("has one level-1 heading and a link back to the form (AC3)", () => {
      const page = html();
      expect(page.match(/<h1[\s>]/g) ?? []).toHaveLength(1);
      const hrefs = [...page.matchAll(/<a[^>]*\bhref="([^"]*)"/g)].map((m) => m[1]);
      expect(hrefs).toContain("/#anfrage");
    });

    test("has no script (AC3)", () => {
      expect(html()).not.toMatch(/<script[\s>]/i);
    });
  });
}

test("the error page offers an email address to write to (AC3)", () => {
  const page = readFileSync(dist(fileOf(enquiryPages(siteConfig.defaultLocale).error)), "utf8");
  expect(page).toMatch(/<a[^>]*\bhref="mailto:[^"]+"/);
});
