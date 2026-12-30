import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { visibleTemplateText } from "../tests/visible-text";

const FILES = ["../src/components/Programmes.astro", "../src/components/Listen.astro"];

for (const file of FILES) {
  test(`${file.split("/").pop()} has no visitor text in its template (AC3)`, () => {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    expect(visibleTemplateText(source).match(/\p{L}+/gu) ?? []).toEqual([]);
    expect(source.match(/\b(aria-label|alt|title|placeholder)="[^"{]*\p{L}[^"]*"/gu) ?? []).toEqual(
      [],
    );
  });
}
