import { readFileSync } from "node:fs";
import { z } from "astro/zod";
import { describe, expect, it } from "vitest";
import { readEntry, text } from "../../tests/content";
import { siteConfig } from "../site.config";
import { createHeroSchema } from "./hero";

const schema = createHeroSchema(() => z.string());

const valid = {
  tagline: "Stuttgart · Salonmusik, Tanzmusik, Jazz",
  heading: "Ein Abend, der nachklingt",
  lead: "Zeitlose Klassiker und unvergessliche Melodien — der ganze Abend aus einer Hand.",
  actionLabel: "Anlass & Termin prüfen",
  actionHref: "#anfrage",
  image: "hero.jpeg",
  imageAlt: "Das Ensemble in der Klosterbibliothek Roggenburg",
  draft: true,
};

const TEXT_FIELDS = [
  "tagline",
  "heading",
  "lead",
  "actionLabel",
  "actionHref",
  "imageAlt",
] as const;

// Visitor texts come from the content entry: authors change them in the CMS
// (ADR 0006, issue #19), so the tests read them instead of retyping them.
// Read inside the tests, so an unreadable entry fails only the tests using it.
const readHeroEntry = () => readEntry(new URL("../content/hero/de/hero.yaml", import.meta.url));

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

describe("hero schema (AC4)", () => {
  it("accepts a complete entry", () => {
    expect(schema.safeParse(valid).success).toBe(true);
  });

  it("accepts an absolute-path action target", () => {
    expect(schema.safeParse({ ...valid, actionHref: "/kontakt/" }).success).toBe(true);
  });

  for (const field of TEXT_FIELDS) {
    it(`rejects a missing ${field}`, () => {
      const { [field]: _omitted, ...rest } = valid;
      expect(schema.safeParse(rest).success).toBe(false);
    });
    it(`rejects an empty ${field}`, () => {
      expect(schema.safeParse({ ...valid, [field]: "" }).success).toBe(false);
    });
  }

  it("rejects a missing draft", () => {
    const { draft: _draft, ...rest } = valid;
    expect(schema.safeParse(rest).success).toBe(false);
  });

  it("rejects a missing image", () => {
    const { image: _image, ...rest } = valid;
    expect(schema.safeParse(rest).success).toBe(false);
  });

  for (const href of [
    "anfrage",
    "https://example.org/",
    "mailto:a@b.de",
    "./x",
    " #anfrage",
    "x#y",
  ]) {
    it(`rejects actionHref ${JSON.stringify(href)}`, () => {
      expect(schema.safeParse({ ...valid, actionHref: href }).success).toBe(false);
    });
  }
});

describe("hero texts live in content, not in source (AC4, AC5)", () => {
  for (const file of ["./../components/Hero.astro", "./../pages/index.astro"]) {
    it(`${file} contains none of the visitor texts`, () => {
      const entry = readHeroEntry();
      const visitorTexts = ["tagline", "heading", "lead", "actionLabel", "imageAlt"].map((key) =>
        text(entry, key),
      );
      const src = read(file);
      for (const t of visitorTexts) expect(src).not.toContain(t);
      expect(src).not.toContain(siteConfig.name);
    });
  }

  it("the de content entry is valid for the schema", () => {
    expect(schema.safeParse(readHeroEntry()).success).toBe(true);
  });
});
