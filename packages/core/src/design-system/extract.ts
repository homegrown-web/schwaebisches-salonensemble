// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { DesignSyncError } from "./error.ts";
import { attribute, tokenize, type Attribute, type Token } from "./html.ts";

type Condition =
  | { readonly kind: "tag"; readonly name: string }
  | { readonly kind: "id"; readonly value: string }
  | { readonly kind: "class"; readonly value: string }
  | { readonly kind: "attr"; readonly name: string; readonly value: string | undefined };

const PART =
  /([A-Za-z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[\s*([\w:-]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([\w-]+))\s*)?\]/y;

/**
 * Parses one compound selector: an optional tag name followed by any number
 * of `#id`, `.class`, `[attr]` and `[attr="value"]`. No combinators.
 */
function parseSelector(selector: string): Condition[] {
  const conditions: Condition[] = [];
  const text = selector.trim();
  let i = 0;
  while (i < text.length) {
    PART.lastIndex = i;
    const m = PART.exec(text);
    if (!m || (m[1] !== undefined && i > 0)) {
      throw new DesignSyncError(
        `Selector "${selector}" is not supported: use one compound selector such as section.hero or div[data-enquiry-bar].`,
      );
    }
    if (m[1] !== undefined) conditions.push({ kind: "tag", name: m[1].toLowerCase() });
    else if (m[2] !== undefined) conditions.push({ kind: "id", value: m[2] });
    else if (m[3] !== undefined) conditions.push({ kind: "class", value: m[3] });
    else
      conditions.push({
        kind: "attr",
        name: (m[4] ?? "").toLowerCase(),
        value: m[5] ?? m[6] ?? m[7],
      });
    i = PART.lastIndex;
  }
  if (conditions.length === 0) throw new DesignSyncError(`Selector "${selector}" is empty.`);
  return conditions;
}

function matches(name: string, attrs: readonly Attribute[], conditions: Condition[]): boolean {
  return conditions.every((c) => {
    switch (c.kind) {
      case "tag":
        return c.name === name;
      case "id":
        return attribute(attrs, "id") === c.value;
      case "class":
        return (attribute(attrs, "class") ?? "").split(/\s+/).includes(c.value);
      case "attr": {
        const value = attribute(attrs, c.name);
        return value !== undefined && (c.value === undefined || value === c.value);
      }
    }
  });
}

type StartToken = Extract<Token, { kind: "start" }>;

/** An element found in a page, with the chain of elements around it. */
export interface FoundElement {
  /** The page the element was found in. */
  readonly html: string;
  /** Start tags of the enclosing elements, outermost first (`html`, `body`, …). */
  readonly ancestors: readonly StartToken[];
  /**
   * Where each ancestor's outer HTML ends (after its end tag), in the order of
   * `ancestors`; the end of the page for an ancestor that is never closed.
   */
  readonly ancestorEnds: readonly number[];
  /** The element's own start tag. */
  readonly element: StartToken;
  /** Offsets of the element's outer HTML in `html`. */
  readonly start: number;
  readonly end: number;
}

/**
 * Finds the first element matching `selector` (one compound selector).
 * Throws a DesignSyncError naming the selector if nothing matches.
 */
export function findElement(html: string, selector: string): FoundElement {
  const conditions = parseSelector(selector);
  const stack: StartToken[] = [];
  let found: { element: StartToken; ancestors: StartToken[]; end?: number } | undefined;
  const ends: number[] = [];
  for (const token of tokenize(html)) {
    if (token.kind === "start") {
      if (!found && matches(token.name, token.attrs, conditions)) {
        found = { element: token, ancestors: [...stack] };
        if (token.empty) found.end = token.end;
      }
      if (!token.empty) stack.push(token);
    } else if (token.kind === "end") {
      const open = stack.findLastIndex((t) => t.name === token.name);
      if (open < 0) continue;
      stack.length = open;
      if (!found) continue;
      const depth = found.ancestors.length;
      if (open === depth && found.end === undefined) found.end = token.end;
      // Ancestors close from the innermost outwards.
      for (let i = depth - 1 - ends.length; i >= open; i--) ends.unshift(token.end);
      if (open === 0 && found.end !== undefined) break;
    }
  }
  if (!found) throw new DesignSyncError(`Nothing in the page matches the selector "${selector}".`);
  if (found.end === undefined) {
    throw new DesignSyncError(`The element matching "${selector}" is never closed.`);
  }
  while (ends.length < found.ancestors.length) ends.unshift(html.length);
  return {
    html,
    ancestors: found.ancestors,
    ancestorEnds: ends,
    element: found.element,
    start: found.element.start,
    end: found.end,
  };
}

/**
 * The first element matching `selector`, as outer HTML wrapped in the start
 * and end tags of its ancestors (their other children dropped), so that CSS
 * relying on the element's context (`body`, an enclosing section) still applies.
 */
export function extractElement(html: string, selector: string): string {
  const found = findElement(html, selector);
  const open = found.ancestors.map((t) => html.slice(t.start, t.end)).join("");
  const close = found.ancestors
    .map((t) => `</${t.name}>`)
    .reverse()
    .join("");
  return open + html.slice(found.start, found.end) + close;
}
