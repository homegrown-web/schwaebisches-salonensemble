/**
 * Replaces every match of `pattern` (needs the `g` flag), by default with
 * nothing, and repeats until none is left. A single pass can join the text
 * around a match into a new one, e.g. `<!<!-- a -->-- b -->` (CodeQL:
 * incomplete multi-character sanitization).
 */
export function removeAll(source: string, pattern: RegExp, replacement = ""): string {
  let previous: string;
  let current = source;
  do {
    previous = current;
    current = current.replace(pattern, replacement);
  } while (current !== previous);
  return current;
}

/** Template part of an Astro file without expressions, tags, styles, scripts and comments. */
export function visibleTemplateText(source: string): string {
  const parts = source.split(/^---\s*$/m);
  let template = parts.length >= 3 ? parts.slice(2).join("---") : source;
  template = removeAll(template, /<(style|script)[\s\S]*?<\/\1>/g);
  template = removeAll(template, /<!--[\s\S]*?-->/g);
  // Expressions, innermost first, so `>` inside them cannot end a tag early.
  template = removeAll(template, /\{[^{}]*\}/g);
  return removeAll(template, /<[^>]*>/g, " ");
}
