import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { colourTokens, extractElement } from "@homegrown-web/core";
import { fixtureIndex, stem } from "../e2e/support/design-index";

// Issue #146: the generator turns the built site into the files of the
// design system's `project/` folder. Expectations come from the sources
// (tokens.css, the built pages, the source photos), never retyped.

const site = join(import.meta.dirname, "..");
const dist = join(site, "dist");
const TOKENS_CSS = join(site, "src", "styles", "tokens.css");

// The module is loaded inside each test, so a missing generator fails these
// tests, not the listing of every test file.
const sync = () => import("../design-system/sync");

type Files = Map<string, string | Uint8Array>;

const text = (v: string | Uint8Array | undefined): string =>
  v === undefined ? "" : typeof v === "string" ? v : new TextDecoder().decode(v);

function ref(): string {
  return execFileSync("git", ["rev-parse", "HEAD"], { cwd: site, encoding: "utf8" }).trim();
}

async function build(
  options: { omit?: string[]; components?: unknown[] } = {},
): Promise<{ files: Files; blobs: Map<string, string> }> {
  const { buildDesignSystem } = await sync();
  const { index, blobs } = fixtureIndex(options.omit);
  const files = await buildDesignSystem({
    dist,
    index,
    ref: ref(),
    ...(options.components ? { components: options.components as never } : {}),
  });
  return { files, blobs };
}

function builtPage(path: string): string {
  const candidates = path.endsWith("/")
    ? [join(dist, path, "index.html")]
    : [join(dist, path, "index.html"), join(dist, `${path}.html`)];
  const file = candidates.find((f) => existsSync(f));
  if (!file) throw new Error(`No built page for ${path}`);
  return readFileSync(file, "utf8");
}

/** Text content of markup, tags dropped and whitespace collapsed. */
const textOf = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Start-tag names in order; `picture`/`source` left out, as images are rewritten (AC3). */
const tagsOf = (html: string) =>
  [...html.matchAll(/<([a-zA-Z][\w-]*)/g)]
    .map((m) => (m[1] ?? "").toLowerCase())
    .filter((t) => t !== "picture" && t !== "source");

/** CSS with every `url(...)` emptied: previews point fonts and images elsewhere. */
const withoutUrls = (css: string) => css.replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)/g, "url()");

const imgSrcs = (html: string) =>
  [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => /\ssrc="([^"]*)"/.exec(m[0])?.[1] ?? "");

describe("buildDesignSystem (#146)", () => {
  it("tokens.json lists exactly the colour tokens of tokens.css with name, value and usage (AC1)", async () => {
    const { files } = await build();
    const json = JSON.parse(text(files.get("tokens.json"))) as {
      color?: { tokens?: unknown };
    };
    expect(json.color?.tokens).toEqual(colourTokens(readFileSync(TOKENS_CSS, "utf8")));
  });

  it("each listed component gets a preview with its rendered markup and the built stylesheet, and no script (AC2)", async () => {
    const { components } = await sync();
    const { files } = await build();
    expect(components.length).toBeGreaterThan(0);
    for (const c of components) {
      const preview = text(files.get(`components/${c.name}/preview.html`));
      expect(preview, c.name).not.toBe("");
      expect(preview, c.name).not.toMatch(/<script\b/i);

      const page = builtPage(c.page);
      const fromPage = extractElement(page, c.selector).replace(
        /<script\b[^>]*>[\s\S]*?<\/script>/gi,
        "",
      );
      const fromPreview = extractElement(preview, c.selector);
      expect(textOf(fromPreview), c.name).toBe(textOf(fromPage));
      expect(tagsOf(fromPreview), c.name).toEqual(tagsOf(fromPage));

      const sheets = [...page.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)]
        .map((m) => /href="\/(_astro\/[^"]+\.css)"/.exec(m[0])?.[1])
        .filter((h): h is string => h !== undefined);
      const styleBlocks = [...page.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)]
        .map((m) => (m[1] ?? "").trim())
        .filter((css) => css !== "");
      expect(sheets.length + styleBlocks.length, c.name).toBeGreaterThan(0);
      for (const sheet of sheets) {
        const css = readFileSync(join(dist, sheet), "utf8").trim();
        expect(withoutUrls(preview), `${c.name}: ${sheet}`).toContain(withoutUrls(css));
      }
      for (const [i, css] of styleBlocks.entries()) {
        expect(withoutUrls(preview), `${c.name}: <style> #${i + 1}`).toContain(withoutUrls(css));
      }
    }
  });

  it("a listed section that matches nothing fails the run and names it (AC2)", async () => {
    await expect(
      build({
        components: [
          {
            name: "MissingSection",
            page: "/",
            selector: "section.no-such-section",
            group: "Sections",
            height: 600,
          },
        ],
      }),
    ).rejects.toThrow(/MissingSection/);
  });

  it("every image in every preview resolves to the asset record of its source photo (AC3)", async () => {
    const { components } = await sync();
    const { index } = fixtureIndex();
    const records = Object.values(index.assetGroups).flatMap((g) => g.files);
    const { files } = await build();
    let images = 0;
    for (const c of components) {
      const preview = text(files.get(`components/${c.name}/preview.html`));
      const built = imgSrcs(extractElement(builtPage(c.page), c.selector));
      const shown = imgSrcs(extractElement(preview, c.selector));
      expect(shown.length, c.name).toBe(built.length);
      shown.forEach((src, i) => {
        const expected = records.find((r) => stem(r.name) === stem(built[i] ?? ""));
        expect(expected, `${c.name}: ${built[i]}`).toBeDefined();
        expect(src, `${c.name}: ${built[i]}`).toBe(`/_blob/${expected?.blob}`);
      });
      // No image anywhere else in the preview points outside the assets.
      for (const src of imgSrcs(preview)) expect(src, c.name).toMatch(/^\/_blob\/[^/]+$/);
      images += shown.length;
    }
    expect(images).toBeGreaterThan(0);
  });

  it("an image with no asset record fails the run and names the file (AC3)", async () => {
    const { components } = await sync();
    const withImage = components.find(
      (c) => imgSrcs(extractElement(builtPage(c.page), c.selector)).length > 0,
    );
    expect(withImage).toBeDefined();
    const src = imgSrcs(extractElement(builtPage(withImage!.page), withImage!.selector))[0] ?? "";
    const record = Object.values(fixtureIndex().index.assetGroups)
      .flatMap((g) => g.files)
      .find((r) => stem(r.name) === stem(src));
    expect(record).toBeDefined();
    await expect(build({ omit: [record!.name], components: [withImage] })).rejects.toThrow(
      new RegExp(stem(src).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    );
  });

  it("two runs on the same input give byte-identical files (AC4)", async () => {
    const first = (await build()).files;
    const second = (await build()).files;
    expect([...second.keys()].sort()).toEqual([...first.keys()].sort());
    for (const [key, value] of first) {
      const other = second.get(key);
      const a = typeof value === "string" ? Buffer.from(value) : Buffer.from(value);
      const b = typeof other === "string" ? Buffer.from(other) : Buffer.from(other ?? "");
      expect(a.equals(b), key).toBe(true);
    }
  });
});
