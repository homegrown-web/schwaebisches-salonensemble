// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

/**
 * A minimal HTML tokenizer for well-formed generator output (Astro builds).
 * It is not a full HTML5 parser: no implied end tags, no entity decoding.
 * That is enough to cut elements out of a built page and rewrite tags.
 */

export type Attribute = readonly [name: string, value: string | null];

export type Token =
  | {
      readonly kind: "start";
      readonly name: string;
      readonly attrs: readonly Attribute[];
      /** `<x />`, or an element that never has content (void element). */
      readonly empty: boolean;
      readonly start: number;
      readonly end: number;
    }
  | { readonly kind: "end"; readonly name: string; readonly start: number; readonly end: number }
  | { readonly kind: "text" | "comment" | "doctype"; readonly start: number; readonly end: number };

const VOID = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "track",
  "wbr",
]);

/** Elements whose content is text up to their own end tag. */
const RAW_TEXT = new Set(["script", "style", "textarea", "title"]);

const NAME = /[A-Za-z][\w:-]*/y;
const SPACE = /[\s/]*/y;
const ATTR_NAME = /[^\s"'>/=]+/y;
const ATTR_VALUE = /\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/y;

function match(re: RegExp, text: string, at: number): RegExpExecArray | null {
  re.lastIndex = at;
  return re.exec(text);
}

/** Reads one start tag at `at` (pointing at `<`), or returns null. */
function readStartTag(html: string, at: number): Extract<Token, { kind: "start" }> | null {
  const name = match(NAME, html, at + 1);
  if (!name) return null;
  const attrs: Attribute[] = [];
  let i = at + 1 + name[0].length;
  for (;;) {
    const space = match(SPACE, html, i)?.[0] ?? "";
    i += space.length;
    if (i >= html.length) return null;
    if (html[i] === ">") {
      const selfClosing = space.endsWith("/");
      const tagName = name[0].toLowerCase();
      return {
        kind: "start",
        name: tagName,
        attrs,
        empty: selfClosing || VOID.has(tagName),
        start: at,
        end: i + 1,
      };
    }
    const attr = match(ATTR_NAME, html, i);
    if (!attr) return null;
    i += attr[0].length;
    const value = match(ATTR_VALUE, html, i);
    if (value) {
      attrs.push([attr[0].toLowerCase(), value[1] ?? value[2] ?? value[3] ?? ""]);
      i += value[0].length;
    } else {
      attrs.push([attr[0].toLowerCase(), null]);
    }
  }
}

/** Splits `html` into tokens that together cover the whole input. */
export function tokenize(html: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let textStart = 0;
  const flushText = (until: number): void => {
    if (until > textStart) tokens.push({ kind: "text", start: textStart, end: until });
  };
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt < 0) break;
    if (html.startsWith("<!--", lt)) {
      const close = html.indexOf("-->", lt + 4);
      const end = close < 0 ? html.length : close + 3;
      flushText(lt);
      tokens.push({ kind: "comment", start: lt, end });
      i = textStart = end;
    } else if (html[lt + 1] === "!" || html[lt + 1] === "?") {
      const end = html.indexOf(">", lt) + 1 || html.length;
      flushText(lt);
      tokens.push({ kind: "doctype", start: lt, end });
      i = textStart = end;
    } else if (html[lt + 1] === "/") {
      const name = match(NAME, html, lt + 2);
      const close = html.indexOf(">", lt);
      if (!name || close < 0) {
        i = lt + 1;
        continue;
      }
      flushText(lt);
      tokens.push({ kind: "end", name: name[0].toLowerCase(), start: lt, end: close + 1 });
      i = textStart = close + 1;
    } else {
      const tag = readStartTag(html, lt);
      if (!tag) {
        i = lt + 1;
        continue;
      }
      flushText(lt);
      tokens.push(tag);
      i = textStart = tag.end;
      if (RAW_TEXT.has(tag.name) && !tag.empty) {
        const close = html.toLowerCase().indexOf(`</${tag.name}`, i);
        const until = close < 0 ? html.length : close;
        if (until > i) tokens.push({ kind: "text", start: i, end: until });
        i = textStart = until;
      }
    }
  }
  flushText(html.length);
  return tokens;
}

/** The value of attribute `name`, `""` for a bare attribute, or undefined. */
export function attribute(attrs: readonly Attribute[], name: string): string | undefined {
  const found = attrs.find(([n]) => n === name);
  return found ? (found[1] ?? "") : undefined;
}

/** Serializes a start tag from its name and attributes. */
export function startTag(name: string, attrs: readonly Attribute[]): string {
  const parts = attrs.map(([n, v]) => (v === null ? n : `${n}="${v.replaceAll('"', "&quot;")}"`));
  return `<${[name, ...parts].join(" ")}>`;
}
