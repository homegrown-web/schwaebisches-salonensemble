// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { DesignSyncError } from "./error.ts";
import type { FoundElement } from "./extract.ts";
import { attribute, startTag, tokenize, type Attribute } from "./html.ts";

/** How a preview appears as a card in the Design System page. */
export interface Card {
  /** Section of the component table. */
  readonly group: string;
  /** Row height in px (the page grows it to fit). */
  readonly height: number;
}

export interface PreviewInput {
  /** The component's element in its page (see `findElement`). */
  readonly found: FoundElement;
  /** The page's whole stylesheet, already rewritten for the design system. */
  readonly css: string;
  readonly card: Card;
  /** Maps an image URL of the build to its upload; throws if there is none. */
  readonly resolveImage: (src: string) => string;
  /** Attributes removed from the component's own element, e.g. `hidden` set for a script to lift. */
  readonly removeAttributes?: readonly string[];
}

/** Elements a preview must not contain: no script runs, no frame loads. */
const DROPPED = new Set(["script", "noscript", "iframe", "frame", "object", "embed", "portal"]);

function attr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
}

/** Rewrites one start tag for the preview, or returns it unchanged. */
function rewriteStart(
  name: string,
  attrs: readonly Attribute[],
  resolveImage: (src: string) => string,
  remove: ReadonlySet<string>,
): Attribute[] | undefined {
  // Event handler attributes are scripts too.
  let next = attrs.filter(([n]) => !remove.has(n) && !n.startsWith("on"));
  let changed = next.length !== attrs.length;
  if (name === "img") {
    // One file per image: the frame shows the upload of the source photo.
    next = next
      .filter(([n]) => n !== "srcset" && n !== "sizes" && n !== "loading")
      .map(([n, v]) => (n === "src" && v !== null ? [n, resolveImage(v)] : [n, v]));
    changed = true;
  }
  if (next.some(([n, v]) => n === "style" && v !== null && /url\(/i.test(v))) {
    throw new DesignSyncError(
      "An inline style with url() is not supported in previews; move the image to an <img>.",
    );
  }
  return changed ? next : undefined;
}

/** Ancestors that never constrain a component's layout, so their other children are dropped. */
const PAGE_FRAME = new Set(["html", "body", "main"]);

/**
 * Marks the siblings that stay in the preview only to keep the layout
 * (columns of a grid, the share of a flex row): no height, not visible.
 */
const CONTEXT_ATTRIBUTE = "data-ds-context";
const CONTEXT_CSS = `[${CONTEXT_ATTRIBUTE}]{visibility:hidden!important;height:0!important;min-height:0!important;max-height:0!important;margin-block:0!important;padding-block:0!important;border-block-width:0!important;overflow:hidden!important}`;

/**
 * The markup of `html` from `from` to `to` for a preview: without scripts,
 * frames and `<source>` elements, with images pointing at uploads. Elements
 * beside the path to the component keep their place but are collapsed.
 */
function cleanMarkup(
  found: FoundElement,
  from: number,
  to: number,
  resolveImage: (src: string) => string,
  removeAttributes: readonly string[],
): string {
  const slice = found.html.slice(from, to);
  const path = new Set([...found.ancestors.map((t) => t.start), found.start]);
  const out: string[] = [];
  const open: { name: string; onPath: boolean }[] = [];
  let dropDepth = 0;
  let dropping: string | undefined;
  for (const token of tokenize(slice)) {
    const raw = slice.slice(token.start, token.end);
    const at = from + token.start;
    if (dropping) {
      if (token.kind === "start" && token.name === dropping && !token.empty) dropDepth++;
      if (token.kind === "end" && token.name === dropping && --dropDepth === 0)
        dropping = undefined;
      continue;
    }
    if (token.kind === "start") {
      if (DROPPED.has(token.name)) {
        if (!token.empty) {
          dropping = token.name;
          dropDepth = 1;
        }
        continue;
      }
      if (token.name === "source") continue;
      const onPath = path.has(at) && at <= found.start;
      const parentOnPath = open.at(-1)?.onPath ?? false;
      const insideComponent = at > found.start && at < found.end;
      const context = parentOnPath && !onPath && !insideComponent;
      const remove = new Set(at === found.start ? removeAttributes : []);
      let attrs = rewriteStart(token.name, token.attrs, resolveImage, remove);
      if (context) attrs = [...(attrs ?? token.attrs), [CONTEXT_ATTRIBUTE, null]];
      out.push(attrs ? startTag(token.name, attrs) : raw);
      if (!token.empty) open.push({ name: token.name, onPath });
    } else if (token.kind === "end") {
      const index = open.findLastIndex((o) => o.name === token.name);
      if (index >= 0) open.length = index;
      out.push(raw);
    } else if (token.kind !== "comment") {
      out.push(raw);
    }
  }
  return out.join("");
}

/** The page's `<meta name="viewport">`, so the preview lays out at the same width. */
function viewportMeta(html: string): string {
  for (const token of tokenize(html)) {
    if (
      token.kind === "start" &&
      token.name === "meta" &&
      attribute(token.attrs, "name") === "viewport"
    ) {
      return startTag("meta", token.attrs);
    }
    if (token.kind === "start" && token.name === "body") break;
  }
  return "";
}

/** The card marker the Design System page reads from line 1 of a preview. */
export function cardMarker(card: Card): string {
  if (!Number.isInteger(card.height) || card.height < 40 || card.height > 4000) {
    throw new DesignSyncError(`Card height ${card.height} is outside 40–4000 px.`);
  }
  return `<!-- @dsCard group="${attr(card.group)}" height=${card.height} -->`;
}

/**
 * A component's `preview.html` for the Design System: line 1 is the card
 * marker, then a document with the page's stylesheet and the component's
 * markup inside its ancestors (`html`, `body`, …), and no script.
 */
export function renderPreview(input: PreviewInput): string {
  const { found, css, card, resolveImage } = input;
  if (/<\/style/i.test(css)) throw new DesignSyncError("The stylesheet contains </style.");
  // The component's layout depends on its section, so the preview keeps the
  // section (the outermost ancestor below html, body and main) with the other
  // children collapsed; above it only the ancestors' own tags remain.
  const rootIndex = found.ancestors.findIndex((t) => !PAGE_FRAME.has(t.name));
  const frame = rootIndex < 0 ? found.ancestors : found.ancestors.slice(0, rootIndex);
  const from = rootIndex < 0 ? found.start : (found.ancestors[rootIndex]?.start ?? found.start);
  const to = rootIndex < 0 ? found.end : (found.ancestorEnds[rootIndex] ?? found.end);
  const markup = cleanMarkup(found, from, to, resolveImage, input.removeAttributes ?? []);
  const tags = frame.map((t) => ({
    name: t.name,
    tag: startTag(
      t.name,
      t.attrs.filter(([n]) => !n.startsWith("on")),
    ),
  }));
  const root = tags[0]?.name === "html" ? tags.shift() : undefined;
  const outer = root?.tag ?? '<html lang="en">';
  const openTags = tags.map((a) => a.tag).join("");
  const close = tags
    .map((a) => `</${a.name}>`)
    .reverse()
    .join("");
  const context = markup.includes(CONTEXT_ATTRIBUTE) ? `<style>${CONTEXT_CSS}</style>` : "";
  const head = `<head><meta charset="utf-8">${viewportMeta(found.html)}<style>${css}</style>${context}</head>`;
  return `${cardMarker(card)}\n<!doctype html>\n${outer}${head}${openTags}${markup}${close}</html>\n`;
}
