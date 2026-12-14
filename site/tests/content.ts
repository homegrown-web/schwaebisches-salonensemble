/**
 * Reads a flat content entry (`key: value` per line, as in
 * `src/content/hero/<locale>/hero.yaml`) so tests take expected texts from
 * the entry instead of retyping them (`.claude/rules/testing.md`). Test
 * helper only; it refuses nested YAML rather than misreading it.
 */
import { readFileSync } from "node:fs";

export type FlatEntry = Readonly<Record<string, string | boolean>>;

/** Parses the YAML subset used by flat content entries. */
export function parseFlatYaml(text: string): FlatEntry {
  const entry: Record<string, string | boolean> = {};
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trimEnd();
    if (line.trim() === "" || line.trimStart().startsWith("#")) continue;
    const match = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (!match) throw new Error(`Line ${index + 1} is not a flat "key: value" pair: ${raw}`);
    const [, key = "", value = ""] = match;
    entry[key] = parseValue(value, index + 1);
  }
  return entry;
}

function parseValue(value: string, line: number): string | boolean {
  if (value === "true") return true;
  if (value === "false") return false;
  if (value.startsWith('"')) return JSON.parse(value) as string;
  if (value.startsWith("'")) {
    if (!value.endsWith("'") || value.length < 2) throw new Error(`Unclosed quote on line ${line}`);
    return value.slice(1, -1).replaceAll("''", "'");
  }
  // Unquoted values that YAML would read differently: empty, block or flow
  // syntax, anchors, tags, and comments (`#` at the start or after a space).
  if (value === "" || /^[|>[{&*!#]/.test(value) || value.includes(" #")) {
    throw new Error(`Line ${line} uses YAML this helper does not read: ${value}`);
  }
  return value;
}

/** Reads and parses a flat content entry file. */
export function readFlatYaml(path: string | URL): FlatEntry {
  return parseFlatYaml(readFileSync(path, "utf8"));
}

/** The string value of `key`; throws if it is missing or not a string. */
export function text(entry: FlatEntry, key: string): string {
  const value = entry[key];
  if (typeof value !== "string") throw new Error(`Entry has no text field "${key}"`);
  return value;
}
