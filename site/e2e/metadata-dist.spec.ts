import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { imageMetadata } from "astro/assets/utils";
import * as config from "../src/site.config";
import { readEntry, text } from "../tests/content";
import { dist } from "./support/built-pages";
import {
  builtPages,
  canonicals,
  decodeEntities,
  isNoindex,
  jsonLdBlocks,
  metas,
  titles,
} from "./support/metadata";

// Search and link-preview metadata in the build (issue #200). The e2e build is
// not a production build, so the production origin here also proves "in every
// build, including dev" (AC2). Files are read inside the tests.

/** Indexable pages (AC1) and their entries in `src/content/pages/de/`. */
const INDEXABLE = [
  { path: "/", entry: "home" },
  { path: "/impressum/", entry: "impressum" },
  { path: "/datenschutz/", entry: "datenschutz" },
];
const NOT_INDEXABLE = ["/anfrage/danke/", "/anfrage/fehler/", "/404"];

function pageAt(path: string): string {
  const html = builtPages().get(path);
  if (html === undefined) throw new Error(`No built page at ${path}`);
  return html;
}

/** The value of a tag that must exist exactly once and not be empty. */
function only(values: string[], what: string): string {
  expect(values, `number of ${what}`).toHaveLength(1);
  expect(values[0], what).not.toBe("");
  return values[0]!;
}

const meta = (html: string, key: string) => only(metas(html, key), key);
const productionUrl = (path: string) => new URL(path, config.siteOrigin).href;

for (const { path, entry } of INDEXABLE) {
  test.describe(`indexable page ${path}`, () => {
    test("has one title and one description from its content entry (AC1)", () => {
      const html = pageAt(path);
      only(titles(html), "title");
      const source = readEntry(new URL(`../src/content/pages/de/${entry}.yaml`, import.meta.url));
      expect(meta(html, "description")).toBe(text(source, "description"));
    });

    test("has one canonical link to its production URL (AC2)", () => {
      const canonical = only(canonicals(pageAt(path)), "canonical link");
      expect(config.siteOrigin).toBe(new URL(config.siteOrigin).origin);
      expect(canonical).toBe(productionUrl(path));
    });

    test("has Open Graph tags that match title, description and URL (AC3)", () => {
      const html = pageAt(path);
      expect(meta(html, "og:title")).toBe(only(titles(html), "title"));
      expect(meta(html, "og:description")).toBe(meta(html, "description"));
      expect(meta(html, "og:url")).toBe(productionUrl(path));
      expect(meta(html, "og:site_name")).toBe(config.siteConfig.name);
      expect(meta(html, "og:locale")).toMatch(/^de_[A-Z]{2}$/);
      meta(html, "og:type");
    });

    test("has a 1200 × 630 JPEG preview with alt text and a large Twitter card (AC3)", async () => {
      const html = pageAt(path);
      const url = new URL(meta(html, "og:image"));
      expect(url.origin).toBe(config.siteOrigin);
      const bytes = readFileSync(join(dist, decodeURIComponent(url.pathname)));
      const { format, width, height } = await imageMetadata(new Uint8Array(bytes), url.href);
      expect({ format, width, height }).toEqual({ format: "jpg", width: 1200, height: 630 });
      meta(html, "og:image:alt");
      expect(meta(html, "twitter:card")).toBe("summary_large_image");
    });
  });
}

test("titles and descriptions are unique among the indexable pages (AC1)", () => {
  const pages = INDEXABLE.map(({ path }) => pageAt(path));
  const unique = (values: string[]) => new Set(values).size;
  expect(unique(pages.map((html) => only(titles(html), "title")))).toBe(pages.length);
  expect(unique(pages.map((html) => meta(html, "description")))).toBe(pages.length);
});

test("only the home page has a JSON-LD block, a MusicGroup matching its metadata (AC4)", () => {
  const html = pageAt("/");
  const data: unknown = JSON.parse(only(jsonLdBlocks(html), "JSON-LD block"));
  expect(data).toMatchObject({
    "@context": expect.stringMatching(/^https?:\/\/schema\.org\/?$/) as unknown,
    "@type": "MusicGroup",
    name: meta(html, "og:site_name"),
    url: only(canonicals(html), "canonical link"),
    description: meta(html, "description"),
    image: meta(html, "og:image"),
  });
  const withBlock = [...builtPages()].filter(([, other]) => jsonLdBlocks(other).length > 0);
  expect(withBlock.map(([path]) => path)).toEqual(["/"]);
});

for (const path of NOT_INDEXABLE) {
  test(`${path} is noindex and has no canonical link (AC5)`, () => {
    const html = pageAt(path);
    expect(isNoindex(html)).toBe(true);
    expect(canonicals(html)).toEqual([]);
  });
}

test("sitemap.xml lists exactly the canonical URLs of all indexable pages (AC6)", () => {
  const xml = readFileSync(join(dist, "sitemap.xml"), "utf8");
  expect(xml).toMatch(/<urlset[^>]*\bxmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
  const listed = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => decodeEntities(m[1]!).trim());
  // Every built page that is not noindex, so a page added later counts too.
  const indexable = [...builtPages()].filter(([, html]) => !isNoindex(html));
  expect(listed.sort()).toEqual(indexable.map(([path]) => productionUrl(path)).sort());
  expect(listed).toEqual(expect.arrayContaining(INDEXABLE.map(({ path }) => productionUrl(path))));
});

test("robots.txt allows crawling and points to the sitemap (AC6)", () => {
  const lines = readFileSync(join(dist, "robots.txt"), "utf8")
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*/, "").trim());
  const values = (field: string) =>
    lines
      .filter((line) => line.toLowerCase().startsWith(`${field}:`))
      .map((line) => line.slice(field.length + 1).trim());
  expect(values("user-agent")).toContain("*");
  expect(values("disallow").filter((rule) => rule !== "")).toEqual([]);
  expect(values("sitemap")).toEqual([productionUrl("/sitemap.xml")]);
});
