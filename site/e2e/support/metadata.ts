import { readFileSync } from "node:fs";
import { dist, htmlFiles, toPath } from "./built-pages";

// Metadata of a built page, read from its file (issue #200). Reads inside the
// call, so a missing `dist` fails the calling test only.

/** All built pages as path → HTML, e.g. `/impressum/`; the 404 page is `/404`. */
export function builtPages(): Map<string, string> {
  return new Map(htmlFiles(dist).map((file) => [toPath(file), readFileSync(file, "utf8")]));
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

/** Resolves character references in one pass, as a browser does. */
export function decodeEntities(text: string): string {
  return text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (all, hex, dec, name) => {
    if (hex) return String.fromCodePoint(parseInt(String(hex), 16));
    if (dec) return String.fromCodePoint(Number(dec));
    return NAMED[String(name)] ?? all;
  });
}

type Attributes = Partial<Record<string, string>>;

function tags(html: string, name: string): Attributes[] {
  // Comments are matched too, and dropped, so a tag inside one does not count.
  const pattern = new RegExp(`<!--[\\s\\S]*?-->|<${name}\\b((?:"[^"]*"|'[^']*'|[^'">])*)>`, "gi");
  const found = [...html.matchAll(pattern)].filter((tag) => tag[1] !== undefined);
  return found.map((tag) =>
    Object.fromEntries(
      [
        ...(tag[1] ?? "").matchAll(/([^\s"'=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g),
      ].map((a) => [(a[1] ?? "").toLowerCase(), decodeEntities(a[2] ?? a[3] ?? a[4] ?? "")]),
    ),
  );
}

/** Contents of every `<meta>` with this `name` or `property`. */
export function metas(html: string, key: string): string[] {
  return tags(html, "meta")
    .filter((meta) => meta["name"] === key || meta["property"] === key)
    .map((meta) => (meta["content"] ?? "").trim());
}

/** Targets of every canonical link. */
export function canonicals(html: string): string[] {
  return tags(html, "link")
    .filter((link) => link["rel"]?.toLowerCase().split(/\s+/).includes("canonical"))
    .map((link) => link["href"] ?? "");
}

/** Every document title (an SVG in the body may have a `<title>` of its own). */
export function titles(html: string): string[] {
  const head = html.slice(0, html.indexOf("</head>"));
  return [...head.matchAll(/<title[^>]*>([\s\S]*?)<\/title>/gi)].map((m) =>
    decodeEntities(m[1] ?? "").trim(),
  );
}

/** Raw text of every JSON-LD block. */
export function jsonLdBlocks(html: string): string[] {
  const pattern =
    /<script\b[^>]*\btype=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  return [...html.matchAll(pattern)].map((m) => m[1] ?? "");
}

export function isNoindex(html: string): boolean {
  return metas(html, "robots").some((content) => /\bnoindex\b/i.test(content));
}
