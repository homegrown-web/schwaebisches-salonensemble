// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { DesignSyncError } from "./error.ts";
import type { FoundElement } from "./extract.ts";
import { startTag, tokenize, type Attribute } from "./html.ts";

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

/**
 * Markup from `start` to `end` of the page, without scripts, frames and
 * `<source>` elements, with images pointing at uploads.
 */
function cleanMarkup(
  found: FoundElement,
  resolveImage: (src: string) => string,
  removeAttributes: readonly string[],
): string {
  const { html } = found;
  const slice = html.slice(found.start, found.end);
  const out: string[] = [];
  let dropDepth = 0;
  let dropping: string | undefined;
  for (const token of tokenize(slice)) {
    const raw = slice.slice(token.start, token.end);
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
      const isRoot = token.start === 0;
      const remove = new Set(isRoot ? removeAttributes : []);
      const attrs = rewriteStart(token.name, token.attrs, resolveImage, remove);
      out.push(attrs ? startTag(token.name, attrs) : raw);
    } else if (token.kind === "comment") {
      continue;
    } else {
      out.push(raw);
    }
  }
  return out.join("");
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
  const markup = cleanMarkup(found, resolveImage, input.removeAttributes ?? []);
  const ancestors = found.ancestors.map((t) => ({
    name: t.name,
    tag: startTag(
      t.name,
      t.attrs.filter(([n]) => !n.startsWith("on")),
    ),
  }));
  const root = ancestors[0]?.name === "html" ? ancestors.shift() : undefined;
  const outer = root?.tag ?? '<html lang="en">';
  const open = ancestors.map((a) => a.tag).join("");
  const close = ancestors
    .map((a) => `</${a.name}>`)
    .reverse()
    .join("");
  const head = `<head><meta charset="utf-8"><style>${css}</style></head>`;
  return `${cardMarker(card)}\n<!doctype html>\n${outer}${head}${open}${markup}${close}</html>\n`;
}
