import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readEntry, text, type ContentEntry } from "../../tests/content";
import { ui } from "../i18n/ui";
import { siteConfig } from "../site.config";

const srcDir = new URL("..", import.meta.url).pathname;

function findSource(name: string): string {
  const hit = (readdirSync(srcDir, { recursive: true }) as string[]).find(
    (f) => f === name || f.endsWith(`/${name}`),
  );
  if (!hit) throw new Error(`${name} not found under src/`);
  return readFileSync(join(srcDir, hit), "utf8");
}

const entry = (rel: string) => readEntry(new URL(`../content/${rel}`, import.meta.url));

function entryTexts(): string[] {
  const footer = entry("footer/de/footer.yaml");
  const claim = footer["claim"] as string[];
  const out = [...claim, text(footer, "credits")];
  for (const name of ["impressum", "datenschutz"]) {
    const legal: ContentEntry = entry(`legal/de/${name}.yaml`);
    out.push(text(legal, "title"));
    for (const s of legal["sections"] as { heading?: string; paragraphs: string[] }[]) {
      if (s.heading) out.push(s.heading);
      out.push(...s.paragraphs);
    }
  }
  return out.map((t) => t.trim()).filter((t) => t.length > 0);
}

function leaves(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object") return Object.values(value).flatMap(leaves);
  return [];
}

const FILES = [
  "SiteFooter.astro",
  "MobileEnquiryBar.astro",
  "LegalPage.astro",
  "impressum.astro",
  "datenschutz.astro",
];

describe("footer, bar and legal pages hold no visitor text (AC4)", () => {
  for (const file of FILES) {
    it(`${file} contains none of the entry texts`, () => {
      const src = findSource(file);
      for (const t of entryTexts()) expect(src).not.toContain(t);
      expect(src).not.toContain(siteConfig.name);
    });

    it(`${file} contains no UI string as a literal`, () => {
      const src = findSource(file);
      for (const s of leaves(ui.de).filter((l) => l.length >= 4)) {
        const escaped = s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        expect(src, `UI string "${s}"`).not.toMatch(new RegExp(`["'\`>]\\s*${escaped}\\s*["'\`<]`));
      }
    });
  }
});
