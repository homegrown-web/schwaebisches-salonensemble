import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { extname } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";
import { dist } from "./support/built-pages";
import { fixtureIndex } from "./support/design-index";

// Issue #146, AC5: a generated preview renders its section with the same size
// and layout as the built page. The preview is shown the way Claude Design's
// card frame shows it: the generated tokens.css is loaded before the
// preview's own content; `/_blob/<id>` serves the asset (here: the source
// photo the fixture record stands for), `../../fonts/<file>` the generated
// font files.

const ORIGIN = "https://design-system.test";
// Size: the box may differ by rounding only.
const SIZE_TOLERANCE_PX = 2;
// Screenshot: a pixel counts as different if a channel differs by more than
// this; photos are scaled from a different source file, so small deviations
// are expected, a shifted layout or a fallback font is not.
const CHANNEL_TOLERANCE = 64;
const MAX_DIFFERENT_PIXELS = 0.02;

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

/**
 * Brings the element into its rendered state: the configured attributes are
 * removed (as in the preview), every image loads now, fonts are ready, and
 * fixed or sticky boxes that are not part of the element are hidden so they
 * cannot cover it in the screenshot.
 */
async function settle(el: Locator, removeAttributes: string[]) {
  await el.evaluate(async (root, attrs) => {
    for (const a of attrs) root.removeAttribute(a);
    for (const other of Array.from(document.body.querySelectorAll("*"))) {
      if (root.contains(other) || other.contains(root)) continue;
      const position = getComputedStyle(other).position;
      if (position === "fixed" || position === "sticky")
        (other as HTMLElement).style.visibility = "hidden";
    }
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

async function measure(el: Locator) {
  await expect(el).toHaveCount(1);
  const box = await el.boundingBox();
  const shot =
    box && box.width > 0 && box.height > 0 ? await el.screenshot({ animations: "disabled" }) : null;
  return { box, shot };
}

/** Share of pixels that differ by more than the channel tolerance, decoded in the browser. */
async function differentPixels(page: Page, a: Buffer, b: Buffer): Promise<number> {
  await page.goto("about:blank");
  return page.evaluate(
    async ({ a, b, tolerance }) => {
      const load = async (base64: string) => {
        const img = new Image();
        img.src = `data:image/png;base64,${base64}`;
        await img.decode();
        return img;
      };
      const [x, y] = await Promise.all([load(a), load(b)]);
      const w = Math.min(x.width, y.width);
      const h = Math.min(x.height, y.height);
      const pixels = (img: HTMLImageElement) => {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, w, h).data;
      };
      const p = pixels(x);
      const q = pixels(y);
      let different = 0;
      for (let i = 0; i < p.length; i += 4) {
        const d = Math.max(
          Math.abs(p[i]! - q[i]!),
          Math.abs(p[i + 1]! - q[i + 1]!),
          Math.abs(p[i + 2]! - q[i + 2]!),
        );
        if (d > tolerance) different++;
      }
      const total = Math.max(x.width, y.width) * Math.max(x.height, y.height);
      // Pixels outside the shared area count as different.
      return (different + (total - w * h)) / total;
    },
    { a: a.toString("base64"), b: b.toString("base64"), tolerance: CHANNEL_TOLERANCE },
  );
}

function previewMatchesPage() {
  return async ({ page }: { page: Page }) => {
    const { files, blobs, components } = await generate();
    expect(components.length).toBeGreaterThan(0);
    await serveDesignSystem(page, files, blobs);

    for (const c of components) {
      await test.step(c.name, async () => {
        const removeAttributes = c.removeAttributes ?? [];

        await page.goto(c.page);
        const onPage = page.locator(c.selector).first();
        await settle(onPage, removeAttributes);
        const built = await measure(onPage);

        await page.goto(`${ORIGIN}/components/${c.name}/preview.html`);
        const inPreview = page.locator(c.selector).first();
        await settle(inPreview, []);
        const shown = await measure(inPreview);

        if (!built.shot) {
          // Not rendered at this width on the page: not rendered in the preview either.
          expect.soft(shown.shot, `${c.name}: rendered in the preview only`).toBeNull();
          return;
        }
        expect.soft(shown.box, `${c.name}: not rendered in the preview`).not.toBeNull();
        if (!shown.box || !shown.shot || !built.box) return;
        expect
          .soft(Math.abs(shown.box.width - built.box.width), `${c.name}: width`)
          .toBeLessThanOrEqual(SIZE_TOLERANCE_PX);
        expect
          .soft(Math.abs(shown.box.height - built.box.height), `${c.name}: height`)
          .toBeLessThanOrEqual(SIZE_TOLERANCE_PX);
        expect
          .soft(await differentPixels(page, built.shot, shown.shot), `${c.name}: screenshot`)
          .toBeLessThanOrEqual(MAX_DIFFERENT_PIXELS);
      });
    }
  };
}

test.describe("mobile", () => {
  test.use(mobile);
  test(
    "each preview renders its section with the same size and layout as the built page (AC5)",
    previewMatchesPage(),
  );
});

test.describe("desktop", () => {
  test.use(desktop);
  test(
    "each preview renders its section with the same size and layout as the built page (AC5)",
    previewMatchesPage(),
  );
});
