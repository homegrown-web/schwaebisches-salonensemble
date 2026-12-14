import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastFailures, type PairKind, type TokenPair } from "../../tests/contrast";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const tokens: Record<string, string> = {};
for (const m of css.matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)) {
  tokens[m[1]!] = m[2]!.toLowerCase();
}

const pair = (foreground: string, background: string, kind: PairKind): TokenPair => ({
  foreground,
  background,
  kind,
});

const PAIRS = [
  pair("text", "page", "text"),
  pair("text", "surface", "text"),
  pair("accent", "page", "text"),
  pair("accent", "surface", "text"),
  pair("link", "page", "text"),
  pair("link", "surface", "text"),
  pair("action", "page", "text"),
  pair("ivory", "action", "text"),
  pair("gold-on-photo", "action", "text"),
  pair("accent", "page", "ui"),
  pair("accent", "surface", "ui"),
  pair("action", "page", "ui"),
  pair("border", "page", "ui"),
  pair("border", "surface", "ui"),
];

describe("site tokens", () => {
  it("--color-accent is #89692e", () => {
    expect(tokens.accent).toBe("#89692e");
  });

  it("--color-border is #918a84", () => {
    expect(tokens.border).toBe("#918a84");
  });

  it("every listed token pair meets its contrast threshold", () => {
    expect(contrastFailures(tokens, PAIRS)).toEqual([]);
  });
});
