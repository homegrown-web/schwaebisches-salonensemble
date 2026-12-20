import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";

const DIST = resolve(import.meta.dirname, "../dist");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

// Read inside the tests, so a missing dist fails this spec only (testing.md).
let cached: { file: string; text: string }[] | undefined;
function sources() {
  return (cached ??= walk(DIST)
    .filter((f) => /\.(html|css)$/.test(f))
    .map((file) => ({ file, text: readFileSync(file, "utf8") })));
}

function fontFaceRules(): string[] {
  return sources().flatMap(({ text }) => text.match(/@font-face\s*\{[^}]*\}/g) ?? []);
}

test.describe("built fonts are self-hosted (AC10)", () => {
  test("dist contains HTML or CSS to inspect", () => {
    expect(sources().length).toBeGreaterThan(0);
  });

  test("no HTML or CSS references Google Fonts hosts", () => {
    for (const { file, text } of sources()) {
      expect(text, file).not.toContain("fonts.googleapis.com");
      expect(text, file).not.toContain("fonts.gstatic.com");
    }
  });

  // Issue #151 AC1 replaced Bodoni Moda with Playfair Display.
  test("there is an @font-face for Playfair Display and one for Jost, none for Bodoni Moda (#151 AC1)", () => {
    const rules = fontFaceRules();
    expect(rules.some((r) => /font-family:\s*["']?Playfair Display/.test(r))).toBe(true);
    expect(rules.some((r) => /font-family:\s*["']?Jost/.test(r))).toBe(true);
    expect(rules.filter((r) => /Bodoni Moda/.test(r))).toEqual([]);
  });

  test("every @font-face url() is a root-relative path to an existing file", () => {
    const urls = fontFaceRules().flatMap((rule) =>
      [...rule.matchAll(/url\(\s*(["']?)([^)"']+)\1\s*\)/g)].map((m) => m[2]!),
    );
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect(url, url).toMatch(/^\/(?!\/)/);
      expect(existsSync(join(DIST, url.split(/[?#]/)[0]!)), url).toBe(true);
    }
  });
});
