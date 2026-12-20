// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

/** A top-level CSS rule: its prelude (selector or at-rule) and its block. */
interface Rule {
  readonly prelude: string;
  readonly body: string;
}

/** Index just after the comment or string starting at `i`, or `i` if none. */
function skipCommentOrString(css: string, i: number): number {
  if (css.startsWith("/*", i)) {
    const close = css.indexOf("*/", i + 2);
    return close < 0 ? css.length : close + 2;
  }
  const quote = css[i];
  if (quote === '"' || quote === "'") {
    let j = i + 1;
    while (j < css.length && css[j] !== quote) j += css[j] === "\\" ? 2 : 1;
    return j + 1;
  }
  return i;
}

function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, "");
}

/** The top-level rules of a stylesheet. Blocks are returned unparsed. */
function topLevelRules(css: string): Rule[] {
  const rules: Rule[] = [];
  let i = 0;
  let preludeStart = 0;
  while (i < css.length) {
    const skipped = skipCommentOrString(css, i);
    if (skipped !== i) {
      i = skipped;
      continue;
    }
    const ch = css[i];
    if (ch === ";") {
      preludeStart = ++i; // a statement such as @import
    } else if (ch === "{") {
      let depth = 1;
      let j = i + 1;
      while (j < css.length && depth > 0) {
        const s = skipCommentOrString(css, j);
        if (s !== j) {
          j = s;
          continue;
        }
        if (css[j] === "{") depth++;
        else if (css[j] === "}") depth--;
        j++;
      }
      rules.push({
        prelude: stripComments(css.slice(preludeStart, i)).trim(),
        body: css.slice(i + 1, j - 1),
      });
      i = preludeStart = j;
    } else {
      i++;
    }
  }
  return rules;
}

/** A declaration in a block, with the comment written directly above it. */
export interface Declaration {
  readonly property: string;
  readonly value: string;
  /** Text of the comment directly above, whitespace collapsed; "" if none. */
  readonly note: string;
}

/** The declarations of a block, in order. */
function declarations(body: string): Declaration[] {
  const found: Declaration[] = [];
  let note = "";
  let lastEnd = -1;
  let i = 0;
  while (i < body.length) {
    if (/\s/.test(body.charAt(i))) {
      i++;
    } else if (body.startsWith("/*", i)) {
      const end = skipCommentOrString(body, i);
      // A comment on the line of the previous declaration belongs to that one.
      const trailing = lastEnd >= 0 && !body.slice(lastEnd, i).includes("\n");
      if (!trailing)
        note = body
          .slice(i + 2, end - 2)
          .replace(/\s+/g, " ")
          .trim();
      i = end;
    } else {
      // A declaration ends at a top-level semicolon or the end of the block.
      let j = i;
      let depth = 0;
      while (j < body.length) {
        const s = skipCommentOrString(body, j);
        if (s !== j) {
          j = s;
          continue;
        }
        const ch = body[j];
        if (ch === "(") depth++;
        else if (ch === ")") depth--;
        else if (ch === ";" && depth === 0) break;
        j++;
      }
      const text = stripComments(body.slice(i, j));
      const colon = text.indexOf(":");
      if (colon > 0) {
        found.push({
          property: text.slice(0, colon).trim(),
          value: text.slice(colon + 1).trim(),
          note,
        });
      }
      note = "";
      i = lastEnd = j + 1;
    }
  }
  return found;
}

/**
 * Custom properties declared in top-level `:root` rules, in source order,
 * each once (a later declaration replaces the value, keeps the position).
 */
export function rootProperties(css: string): Map<string, { value: string; note: string }> {
  const props = new Map<string, { value: string; note: string }>();
  for (const rule of topLevelRules(css)) {
    if (!rule.prelude.split(",").some((s) => s.trim() === ":root")) continue;
    for (const d of declarations(rule.body)) {
      if (!d.property.startsWith("--")) continue;
      const before = props.get(d.property);
      props.set(d.property, { value: d.value, note: d.note || before?.note || "" });
    }
  }
  return props;
}

/** The declarations of every top-level `@font-face` rule. */
export function fontFaces(css: string): Map<string, string>[] {
  return topLevelRules(css)
    .filter((r) => /^@font-face$/i.test(r.prelude))
    .map((r) => new Map(declarations(r.body).map((d) => [d.property.toLowerCase(), d.value])));
}

/** The first `url(...)` in a CSS value, unquoted, or undefined. */
export function firstUrl(value: string): string | undefined {
  const m = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/i.exec(value);
  return m ? (m[1] ?? m[2] ?? m[3]) : undefined;
}

/** Calls `replace` for every `url(...)` in a stylesheet and writes its result back. */
export function rewriteUrls(css: string, replace: (url: string) => string): string {
  return css.replace(
    /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/gi,
    (_all, d?: string, s?: string, u?: string) => `url("${replace(d ?? s ?? u ?? "")}")`,
  );
}
