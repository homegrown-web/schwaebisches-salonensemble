import { readFileSync, statSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { imageMetadata } from "astro/assets/utils";
import { readEntry, text } from "../tests/content";

// The hero's check of built image sizes (issue #19, AC3), moved from
// hero.spec.ts to the Files level of ADR 0009 (issue #98): it reads the built
// home page and its images instead of fetching them in a browser. Files are
// read inside the test, so a missing `dist` fails this spec only.
const ENTRY_URL = new URL("../src/content/hero/de/hero.yaml", import.meta.url);
const DIST = new URL("../dist/", import.meta.url);

function hero() {
  const entry = readEntry(ENTRY_URL);
  return {
    /** Byte size of the entry's original image. */
    originalBytes: statSync(new URL(text(entry, "image"), ENTRY_URL)).size,
  };
}

test("built images are smaller than the original and at most 2400 px wide (AC3)", async () => {
  const { originalBytes: ORIGINAL_BYTES } = hero();
  const dims: { name: string; size: number; width: number }[] = [];
  const html = readFileSync(new URL("index.html", DIST), "utf8");
  const urls = [...html.matchAll(/(?:src|srcset)="([^"]+)"/g)]
    .flatMap((m) => m[1]!.split(",").map((p) => p.trim().split(/\s+/)[0]!))
    .filter((u) => /\.(avif|webp|jpe?g|png)(\?|$)/.test(u));
  expect(urls.length).toBeGreaterThan(0);
  for (const u of new Set(urls)) {
    dims.push(await measure(u));
  }
  for (const d of dims) {
    expect(d.size, d.name).toBeLessThan(ORIGINAL_BYTES);
    expect(d.width, d.name).toBeLessThanOrEqual(2400);
  }
});

/** Byte size and pixel width of a built image, given its URL on the page. */
async function measure(url: string) {
  // The page is served from the root of `dist`; resolve the URL as the
  // browser did, then read the file it names.
  const path = decodeURIComponent(new URL(url, "http://localhost/").pathname);
  const bytes = readFileSync(new URL(`.${path}`, DIST));
  const { width } = await imageMetadata(new Uint8Array(bytes), url);
  return { name: url, size: bytes.length, width };
}
