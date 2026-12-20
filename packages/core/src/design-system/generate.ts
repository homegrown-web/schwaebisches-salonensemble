// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { imageResolver } from "./assets.ts";
import { firstUrl, fontFaces, rewriteUrls, rootProperties } from "./css.ts";
import { DesignSyncError } from "./error.ts";
import { findElement } from "./extract.ts";
import { attribute, tokenize } from "./html.ts";
import { renderPreview } from "./preview.ts";
import { colourTokens, otherTokens, type Token } from "./tokens.ts";

/** One section of a built page that becomes a component of the design system. */
export interface ComponentSpec {
  /** Component name, an ASCII identifier: `components/<name>/`. */
  readonly name: string;
  /** URL path of the built page that shows it, e.g. "/" or "/impressum/". */
  readonly page: string;
  /** One compound selector for its element, e.g. "section.hero". */
  readonly selector: string;
  /** Section of the component table. */
  readonly group: string;
  /** Card row height in px. */
  readonly height: number;
  /** Attributes removed from its element, e.g. `hidden` that a script lifts. */
  readonly removeAttributes?: string[];
}

/** A type style as the Design System page reads it (`tokens.json` `type.groups`). */
export interface TypeStyle {
  readonly name: string;
  readonly fontSize: string;
  /** A number, `"300 800"`, or `"{token}"` for a weight token of the stylesheet. */
  readonly fontWeight?: number | string;
  readonly [key: string]: unknown;
}

export interface TypeGroup {
  readonly name: string;
  /** Key of `type.families`: the `--font-<key>` custom property of the build. */
  readonly family: string;
  readonly styles: readonly TypeStyle[];
}

export interface DesignSystemInput {
  /** The system's title (the site's name). */
  readonly title: string;
  /** Where it comes from, recorded in `tokens.json` `meta`. */
  readonly source: { readonly repo: string; readonly ref: string; readonly package?: string };
  /** The site's token stylesheet: colours and other tokens, each with a usage note. */
  readonly tokensCss: string;
  /** Type styles observed in the components (the code has no type tokens). */
  readonly typeStyles: readonly TypeGroup[];
  readonly components: readonly ComponentSpec[];
  /** The design system's index (`design-system.json`), for its uploads. */
  readonly index: unknown;
  /** Hand-written files copied unchanged, by path under `project/` (README.md, guides). */
  readonly docs: Readonly<Record<string, string>>;
  /** Reads a file of the built site by its path below the build root, e.g. "index.html". */
  readonly readBuild: (path: string) => Uint8Array;
}

/** Files of the design system by path under `project/`, sorted by path. */
export type DesignSystemFiles = Map<string, string | Uint8Array>;

const FONT_FILE = /\.(?:woff2?|ttf|otf)$/i;
/** Astro's Fonts API names each family `<name>-<16 hex digits>`. */
const HASHED_FAMILY = /^(.*\S)-[0-9a-f]{16}$/;

const decoder = new TextDecoder();

function pageFile(page: string): string {
  const path = page.replace(/^\/+/, "");
  return path === "" || path.endsWith("/") ? `${path}index.html` : path;
}

function basename(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function unquote(value: string): string {
  return value.trim().replace(/^(["'])(.*)\1$/, "$2");
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** The page's stylesheet: linked files and `<style>` blocks in document order. */
function pageStylesheet(html: string, readBuild: (path: string) => Uint8Array): string {
  const parts: string[] = [];
  const tokens = tokenize(html);
  tokens.forEach((token, i) => {
    if (token.kind !== "start") return;
    if (
      token.name === "link" &&
      attribute(token.attrs, "rel")?.split(/\s+/).includes("stylesheet")
    ) {
      const href = attribute(token.attrs, "href") ?? "";
      if (/^(?:[a-z]+:)?\/\//i.test(href)) {
        throw new DesignSyncError(`Stylesheet "${href}" is not part of the build.`);
      }
      parts.push(decoder.decode(readBuild(href.replace(/^\/+/, ""))));
    } else if (token.name === "style") {
      const next = tokens[i + 1];
      if (next?.kind === "text") parts.push(html.slice(next.start, next.end));
    }
  });
  return parts.join("\n");
}

/** Clean family names for the build's hashed ones, longest first. */
function familyNames(css: string): [hashed: string, clean: string][] {
  const names = new Map<string, string>();
  for (const face of fontFaces(css)) {
    const family = unquote(face.get("font-family") ?? "");
    const base = family.replace(/ fallback: .*$/, "");
    const m = HASHED_FAMILY.exec(base);
    if (m?.[1]) names.set(base, m[1]);
  }
  return [...names].sort((a, b) => b[0].length - a[0].length);
}

interface Stylesheet {
  /** The stylesheet with clean family names and URLs for a preview. */
  readonly css: string;
  /** Font files it uses: path in the build → path under `project/`. */
  readonly fonts: Map<string, string>;
}

/**
 * The page's stylesheet for previews two folders below `project/`: unchanged
 * but for its URLs (fonts → `../../fonts/`, images → uploads).
 */
function previewStylesheet(raw: string, resolveImage: (src: string) => string): Stylesheet {
  const fonts = new Map<string, string>();
  const css = rewriteUrls(raw, (url) => {
    if (url.startsWith("data:") || url.startsWith("#")) return url;
    if (/^(?:[a-z]+:)?\/\//i.test(url)) {
      throw new DesignSyncError(`The stylesheet loads "${url}" from outside the build.`);
    }
    if (FONT_FILE.test(url)) {
      const file = `fonts/${basename(url)}`;
      fonts.set(url.replace(/^\/+/, ""), file);
      return `../../${file}`;
    }
    return resolveImage(url);
  });
  return { css, fonts };
}

interface Font {
  readonly family: string;
  readonly file: string;
  readonly weight: string;
  readonly style: string;
  readonly unicodeRange?: string;
}

/** The faces of a preview stylesheet that load a file of the design system. */
function fontsOf(css: string): Font[] {
  const fonts: Font[] = [];
  for (const face of fontFaces(css)) {
    const url = firstUrl(face.get("src") ?? "");
    if (!url?.startsWith("../../fonts/")) continue;
    const range = face.get("unicode-range");
    fonts.push({
      family: unquote(face.get("font-family") ?? ""),
      file: url.slice("../../".length),
      weight: face.get("font-weight") ?? "400",
      style: face.get("font-style") ?? "normal",
      ...(range ? { unicodeRange: range.split(/\s*,\s*/).join(", ") } : {}),
    });
  }
  return fonts;
}

/** Family key → stack, from the build's `--font-<key>` properties. */
function familiesOf(css: string): Record<string, string> {
  const families: Record<string, string> = {};
  for (const [property, { value }] of rootProperties(css)) {
    const m = /^--font-([a-z][\w-]*)$/i.exec(property);
    const key = m?.[1];
    if (!key || /^weight/i.test(key) || !/[A-Za-z"']/.test(value)) continue;
    // Astro's metric fallbacks ("X fallback: Arial") exist only in the page's CSS.
    families[key] = value
      .split(",")
      .filter((family) => !/ fallback: /.test(family))
      .join(",");
  }
  return families;
}

/** `{name}` references to weight tokens resolved to their values. */
function resolveStyles(groups: readonly TypeGroup[], other: readonly Token[]): TypeGroup[] {
  const values = new Map(other.map((t) => [t.name, t.value]));
  return groups.map((group) => ({
    ...group,
    styles: group.styles.map((style) => {
      const ref = typeof style.fontWeight === "string" && /^\{(.+)\}$/.exec(style.fontWeight);
      if (!ref) return style;
      const value = values.get(ref[1] ?? "");
      if (value === undefined) {
        throw new DesignSyncError(
          `Type style "${style.name}" refers to the unknown token "${ref[1]}".`,
        );
      }
      return { ...style, fontWeight: /^\d+$/.test(value) ? Number(value) : value };
    }),
  }));
}

/** Families of tokens other than colours, by name prefix (`font-weight-*` → fontWeight). */
function otherFamilies(tokens: readonly Token[]): Record<string, { tokens: Token[] }> {
  const families: Record<string, { tokens: Token[] }> = {};
  for (const token of tokens) {
    const key = token.name.startsWith("font-weight") ? "fontWeight" : "other";
    (families[key] ??= { tokens: [] }).tokens.push(token);
  }
  return families;
}

function fontFormat(file: string): string {
  const ext = file.slice(file.lastIndexOf(".") + 1).toLowerCase();
  return ext === "ttf" ? "truetype" : ext === "otf" ? "opentype" : ext;
}

function tokensCssFile(
  title: string,
  colours: readonly Token[],
  other: readonly Token[],
  families: Record<string, string>,
  fonts: readonly Font[],
): string {
  const lines = [
    `/* ${title} — generated from tokens.json */`,
    "/* Type styles are listed in tokens.json only: the site has no classes for them. */",
    ':root, [data-theme="light"] {',
    ...colours.map((t) => `  --${t.name}: ${t.value};`),
    "}",
    ":root {",
    ...other.map((t) => `  --${t.name}: ${t.value};`),
    ...Object.entries(families).map(([key, stack]) => `  --font-${key}: ${stack};`),
    "}",
    ...fonts.map((f) =>
      [
        "@font-face {",
        `  font-family: "${f.family}";`,
        `  src: url("${f.file}") format("${fontFormat(f.file)}");`,
        `  font-weight: ${f.weight};`,
        `  font-style: ${f.style};`,
        "  font-display: swap;",
        ...(f.unicodeRange ? [`  unicode-range: ${f.unicodeRange};`] : []),
        "}",
      ].join("\n"),
    ),
  ];
  return `${lines.join("\n")}\n`;
}

/**
 * Builds every generated file of a design system from a built site: tokens,
 * fonts and one live preview per configured component, plus the hand-written
 * docs. Pure and deterministic: the same input gives byte-identical files.
 * Throws a DesignSyncError naming what is missing (a usage note, a
 * component's element, an image's upload).
 */
export function generateDesignSystem(input: DesignSystemInput): DesignSystemFiles {
  const colours = colourTokens(input.tokensCss);
  const other = otherTokens(input.tokensCss);
  const resolveImage = imageResolver(input.index);
  const files = new Map<string, string | Uint8Array>();
  const fonts = new Map<string, Font>();
  const fontFiles = new Map<string, string>();
  let families: Record<string, string> = {};
  const sheets = new Map<string, { html: string; sheet: Stylesheet }>();

  const page = (path: string, component: string): { html: string; sheet: Stylesheet } => {
    const cached = sheets.get(path);
    if (cached) return cached;
    let html: string;
    try {
      html = decoder.decode(input.readBuild(pageFile(path)));
    } catch {
      throw new DesignSyncError(`Component "${component}": page "${path}" is not in the build.`);
    }
    const sheet = previewStylesheet(pageStylesheet(html, input.readBuild), resolveImage);
    for (const [from, to] of sheet.fonts) fontFiles.set(to, from);
    // tokens.json and tokens.css name the families plainly ("Playfair Display");
    // the previews keep the build's hashed names, each with its own faces.
    const readable = familyNames(sheet.css);
    const clean = (text: string): string =>
      readable.reduce((s, [hashed, plain]) => s.replaceAll(hashed, plain), text);
    families = { ...familiesOf(clean(sheet.css)), ...families };
    for (const font of fontsOf(clean(sheet.css)))
      if (!fonts.has(font.file)) fonts.set(font.file, font);
    const entry = { html, sheet };
    sheets.set(path, entry);
    return entry;
  };

  for (const component of input.components) {
    if (!/^[A-Za-z_$][\w$]*$/.test(component.name)) {
      throw new DesignSyncError(`Component name "${component.name}" is not an ASCII identifier.`);
    }
    const { html, sheet } = page(component.page, component.name);
    try {
      const found = findElement(html, component.selector);
      files.set(
        `components/${component.name}/preview.html`,
        renderPreview({
          found,
          css: sheet.css,
          card: { group: component.group, height: component.height },
          resolveImage,
          removeAttributes: component.removeAttributes ?? [],
        }),
      );
    } catch (error) {
      if (!(error instanceof DesignSyncError)) throw error;
      throw new DesignSyncError(
        `Component "${component.name}" (${component.page}): ${error.message}`,
      );
    }
  }

  for (const [to, from] of fontFiles) files.set(to, input.readBuild(from));
  const fontList = [...fonts.values()];
  const meta = {
    source: "github",
    repo: input.source.repo,
    ref: input.source.ref,
    ...(input.source.package ? { package: input.source.package } : {}),
    note: "Generated by /design-sync from the built site: colour and other tokens with their usage notes from the token stylesheet, fonts from the build, one live preview per section. Type styles are observed in the components; the code has no type tokens.",
  };
  files.set(
    "tokens.json",
    json({
      name: input.title,
      version: 1,
      meta,
      color: { themes: [{ id: "light", name: "Light" }], tokens: colours },
      type: {
        fonts: fontList,
        families,
        groups: resolveStyles(input.typeStyles, other),
      },
      ...otherFamilies(other),
    }),
  );
  files.set("tokens.css", tokensCssFile(input.title, colours, other, families, fontList));

  for (const [path, text] of Object.entries(input.docs)) {
    if (files.has(path)) {
      throw new DesignSyncError(`Doc "${path}" would replace a generated file.`);
    }
    files.set(path, text);
  }
  return new Map([...files].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}
