import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";

const DIST = resolve(import.meta.dirname, "../dist");
const ORIGINALS = resolve(import.meta.dirname, "../src/assets/references");

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  );
}

test("no original reference photo is sent to the visitor (AC4)", () => {
  expect(existsSync(ORIGINALS), "originals exist in src/assets/references").toBe(true);
  expect(existsSync(DIST), "dist exists").toBe(true);
  const originals = files(ORIGINALS).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f));
  expect(originals.length).toBeGreaterThan(0);
  const built = files(DIST);
  for (const original of originals) {
    const bytes = readFileSync(original);
    for (const file of built) {
      if (statSync(file).size !== bytes.length) continue;
      expect(readFileSync(file).equals(bytes), `${file} is a copy of ${original}`).toBe(false);
    }
  }
});

test("the home page serves the photos as optimised derivatives (AC4)", () => {
  const html = readFileSync(join(DIST, "index.html"), "utf8");
  const section = html.match(/<section[^>]*id="referenzen"[\s\S]*?<\/section>/)?.[0] ?? "";
  const srcs = [...section.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]!);
  expect(srcs.length).toBeGreaterThan(0);
  for (const src of srcs) {
    expect(src).toMatch(/^\/_astro\//);
    expect(existsSync(join(DIST, src))).toBe(true);
  }
});
