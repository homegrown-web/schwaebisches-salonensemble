/**
 * Reads a content entry (e.g. `src/content/hero/<locale>/hero.yaml`) so tests
 * take expected texts from the entry instead of retyping them
 * (`.claude/rules/testing.md`). Uses a real YAML parser, so any valid entry
 * the authors write (block scalars, wrapped strings) reads as the site reads it.
 * Test helper only.
 */
import { readFileSync } from "node:fs";
import { parse } from "yaml";

export type ContentEntry = Readonly<Record<string, unknown>>;

/** Parses a YAML content entry; throws unless the document is a mapping. */
export function parseEntry(source: string): ContentEntry {
  const data: unknown = parse(source);
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Content entry is not a YAML mapping");
  }
  return data as ContentEntry;
}

/** Reads and parses a content entry file. */
export function readEntry(path: string | URL): ContentEntry {
  return parseEntry(readFileSync(path, "utf8"));
}

/**
 * The string value of `key`, trimmed as the content schemas trim it (so a
 * block scalar's final newline does not count); throws if it is missing or
 * not a string.
 */
export function text(entry: ContentEntry, key: string): string {
  const value = entry[key];
  if (typeof value !== "string") throw new Error(`Entry has no text field "${key}"`);
  return value.trim();
}
