import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { extname } from "node:path";
import type { Browser, Locator, Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";
import { dist } from "./support/built-pages";
import { fixtureIndex } from "./support/design-index";

// Issue #146, AC5: a generated preview renders its section with the same size
// and image layout as the built page, which is loaded with JavaScript off. The
// preview is shown the way Claude Design's card frame shows it: the generated
// tokens.css is loaded before the preview's own content; `/_blob/<id>` serves
// the asset (here: the source photo the fixture record stands for),
// `../../fonts/<file>` the generated font files. Pixel likeness is judged in
// review, not here (owner's decision on #146).

const ORIGIN = "https://design-system.test";
// Boxes may differ by rounding only.
const SIZE_TOLERANCE_PX = 2;

type Files = Map<string, string | Uint8Array>;

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
};
const typeOf = (path: string) => TYPES[extname(path).toLowerCase()] ?? "application/octet-stream";

/** The preview as the card frame shows it: tokens.css first, then the preview's content. */
function framed(preview: string): string {
  const tokens = `<link rel="stylesheet" href="/tokens.css">`;
  const head = /<head\b[^>]*>/i.exec(preview);
  if (head) return preview.replace(head[0], head[0] + tokens);
  return tokens + preview;
}

async function generate(): Promise<{
  files: Files;
  blobs: Map<string, string>;
  components: { name: string; page: string; selector: string; removeAttributes?: string[] }[];
}> {
  const { buildDesignSystem, components } = await import("../design-system/sync");
  const { index, blobs } = fixtureIndex();
  const ref = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const files = await buildDesignSystem({ dist, index, ref });
  return { files, blobs, components };
}

async function serveDesignSystem(page: Page, files: Files, blobs: Map<string, string>) {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    const blob = /^\/_blob\/([^/]+)$/.exec(path)?.[1];
    if (blob !== undefined) {
      const file = blobs.get(blob);
      if (!file) return route.fulfill({ status: 404 });
      return route.fulfill({ body: readFileSync(file), contentType: typeOf(file) });
    }
    const key = path.slice(1);
    const value = files.get(key);
    if (value === undefined) return route.fulfill({ status: 404 });
    let body = typeof value === "string" ? Buffer.from(value) : Buffer.from(value);
    if (/^components\/[^/]+\/preview\.html$/.test(key)) body = Buffer.from(framed(body.toString()));
    return route.fulfill({ body, contentType: typeOf(key) });
  });
}

/** Removes the configured attributes (as in the preview) and waits until every image and font has loaded. */
async function settle(el: Locator, removeAttributes: string[]) {
  await el.evaluate(async (root, attrs) => {
    for (const a of attrs) root.removeAttribute(a);
    const images = Array.from(root.querySelectorAll("img"));
    for (const img of images) img.loading = "eager";
    await Promise.all(
      images.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              img.addEventListener("load", resolve, { once: true });
              img.addEventListener("error", resolve, { once: true });
            }),
      ),
    );
    await document.fonts.ready;
  }, removeAttributes);
}

type Box = { x: number; y: number; width: number; height: number };

/** The element's box, or null if it is not rendered; its images' boxes relative to it, in document order. */
async function measure(el: Locator): Promise<{ box: Box | null; images: Box[] }> {
  await expect(el).toHaveCount(1);
  return el.evaluate((root) => {
    const r = root.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return { box: null, images: [] };
    const images = Array.from(root.querySelectorAll("img")).map((img) => {
      const i = img.getBoundingClientRect();
      return { x: i.left - r.left, y: i.top - r.top, width: i.width, height: i.height };
    });
    return { box: { x: r.left, y: r.top, width: r.width, height: r.height }, images };
  });
}

function within(actual: number, expected: number, message: string) {
  expect.soft(Math.abs(actual - expected), message).toBeLessThanOrEqual(SIZE_TOLERANCE_PX);
}

function previewMatchesPage(preset: typeof mobile | typeof desktop) {
  return async ({ page, browser, baseURL }: { page: Page; browser: Browser; baseURL?: string }) => {
    const { files, blobs, components } = await generate();
    expect(components.length).toBeGreaterThan(0);
    await serveDesignSystem(page, files, blobs);

    // The built page with JavaScript off: the state a preview shows (AC2: no script).
    const { viewportPreset: _preset, ...options } = preset;
    const builtContext = await browser.newContext({
      ...options,
      baseURL,
      javaScriptEnabled: false,
    });
    const builtPage = await builtContext.newPage();

    try {
      for (const c of components) {
        await test.step(c.name, async () => {
          await builtPage.goto(c.page);
          const onPage = builtPage.locator(c.selector).first();
          await settle(onPage, c.removeAttributes ?? []);
          const built = await measure(onPage);

          await page.goto(`${ORIGIN}/components/${c.name}/preview.html`);
          const inPreview = page.locator(c.selector).first();
          await settle(inPreview, []);
          const shown = await measure(inPreview);

          if (!built.box) {
            // Not rendered at this width on the page: not rendered in the preview either.
            expect.soft(shown.box, `${c.name}: rendered in the preview only`).toBeNull();
            return;
          }
          expect.soft(shown.box, `${c.name}: not rendered in the preview`).not.toBeNull();
          if (!shown.box) return;
          within(shown.box.width, built.box.width, `${c.name}: width`);
          within(shown.box.height, built.box.height, `${c.name}: height`);

          expect.soft(shown.images.length, `${c.name}: number of images`).toBe(built.images.length);
          built.images.forEach((b, i) => {
            const s = shown.images[i];
            if (!s) return;
            within(s.width, b.width, `${c.name}: image ${i + 1} width`);
            within(s.height, b.height, `${c.name}: image ${i + 1} height`);
            within(s.x, b.x, `${c.name}: image ${i + 1} left offset`);
            within(s.y, b.y, `${c.name}: image ${i + 1} top offset`);
          });
        });
      }
    } finally {
      await builtContext.close();
    }
  };
}

test.describe("mobile", () => {
  test.use(mobile);
  test(
    "each preview renders its section with the same size and layout as the built page (AC5)",
    previewMatchesPage(mobile),
  );
});

test.describe("desktop", () => {
  test.use(desktop);
  test(
    "each preview renders its section with the same size and layout as the built page (AC5)",
    previewMatchesPage(desktop),
  );
});
