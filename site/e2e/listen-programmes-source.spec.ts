import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const FILES = ["../src/components/Programmes.astro", "../src/components/Listen.astro"];

/** Template part of an Astro file without expressions, tags, styles and scripts. */
function visibleText(source: string): string {
  const parts = source.split(/^---\s*$/m);
  let template = parts.length >= 3 ? parts.slice(2).join("---") : source;
  template = template.replace(/<(style|script)[\s\S]*?<\/\1>/g, "");
  template = template.replace(/<!--[\s\S]*?-->/g, "");
  // Expressions, innermost first, so `>` inside them cannot end a tag early.
  for (let i = 0; i < 8; i++) template = template.replace(/\{[^{}]*\}/g, "");
  template = template.replace(/<[^>]*>/g, " ");
  return template;
}

for (const file of FILES) {
  test(`${file.split("/").pop()} has no visitor text in its template (AC3)`, () => {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    expect(visibleText(source).match(/\p{L}+/gu) ?? []).toEqual([]);
    expect(source.match(/\b(aria-label|alt|title|placeholder)="[^"{]*\p{L}[^"]*"/gu) ?? []).toEqual(
      [],
    );
  });
}
