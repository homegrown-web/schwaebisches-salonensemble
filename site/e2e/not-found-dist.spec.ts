import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { removeAll } from "../tests/visible-text";

// Read inside the tests, so a missing dist fails this spec only (testing.md).
let cached: string | undefined;
const html = () =>
  (cached ??= readFileSync(resolve(import.meta.dirname, "../dist/404.html"), "utf8"));

test.describe("dist/404.html (AC1, AC4)", () => {
  test("is German with the approved title", () => {
    expect(html()).toMatch(/<html[^>]*\blang="de"/);
    expect(html()).toMatch(
      /<title>\s*Seite nicht gefunden – Schwäbisches Salonensemble\s*<\/title>/,
    );
  });

  test("has exactly one h1 with the approved heading", () => {
    const h1s = html().match(/<h1[\s>][\s\S]*?<\/h1>/g) ?? [];
    expect(h1s).toHaveLength(1);
    expect(removeAll(h1s[0]!, /<[^>]+>/g).trim()).toBe("Seite nicht gefunden");
  });

  test("has the approved message and the two links", () => {
    expect(html()).toContain("Diese Seite gibt es nicht oder nicht mehr.");
    expect(html()).toMatch(/<a[^>]*\bhref="\/"[^>]*>\s*Zur Startseite\s*<\/a>/);
    expect(html()).toMatch(/<a[^>]*\bhref="\/#anfrage"[^>]*>\s*Zum Anfrageformular\s*<\/a>/);
  });

  test("contains no script element", () => {
    expect(html()).not.toMatch(/<script[\s>]/i);
  });
});
