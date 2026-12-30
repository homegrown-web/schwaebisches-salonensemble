import { removeAll } from "./visible-text";

/**
 * Removes code comments from component or layout source, so a check for
 * hard-coded visitor text ignores what developers write in comments.
 * Handles HTML comments (`<!-- … -->`), block comments (`/* … *\/`, also as
 * `{/* … *\/}` in Astro templates) and `//` line comments. A `//` after `:`
 * (a URL such as `https://…`) or right after a quote or `=` (a
 * protocol-relative URL) is kept.
 */
export function stripComments(source: string): string {
  const code = removeAll(source, /<!--[\s\S]*?-->/g);
  return removeAll(code, /\/\*[\s\S]*?\*\//g).replace(/(^|[^:"'=`\\])\/\/[^\n]*/gm, "$1");
}

/** The labels that occur in `source` outside its comments. */
export function hardCodedLabels(source: string, labels: readonly string[]): string[] {
  const code = stripComments(source);
  return labels.filter((label) => code.includes(label));
}
