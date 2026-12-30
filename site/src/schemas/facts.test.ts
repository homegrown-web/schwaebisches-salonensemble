import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readEntry } from "../../tests/content";
import { ui } from "../i18n/ui";
import { createFactsSchema } from "./facts";

const schema = () => createFactsSchema();

const valid = {
  draft: true,
  facts: [
    { value: "1999", label: "first label" },
    { value: "A–B", label: "second label" },
  ],
};

const readFactsEntry = () => readEntry(new URL("../content/facts/de/facts.yaml", import.meta.url));
const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

describe("facts schema (AC3)", () => {
  it("accepts a complete entry", () => {
    expect(schema().safeParse(valid).success).toBe(true);
  });

  it("accepts a single fact", () => {
    expect(schema().safeParse({ ...valid, facts: [valid.facts[0]] }).success).toBe(true);
  });

  it("rejects a missing draft", () => {
    const { draft: _draft, ...rest } = valid;
    expect(schema().safeParse(rest).success).toBe(false);
  });

  it("rejects a missing facts list", () => {
    const { facts: _facts, ...rest } = valid;
    expect(schema().safeParse(rest).success).toBe(false);
  });

  it("rejects an empty facts list", () => {
    expect(schema().safeParse({ ...valid, facts: [] }).success).toBe(false);
  });

  for (const field of ["value", "label"] as const) {
    it(`rejects a fact with a missing ${field}`, () => {
      const { [field]: _omitted, ...fact } = valid.facts[0]!;
      expect(schema().safeParse({ ...valid, facts: [fact] }).success).toBe(false);
    });
    it(`rejects a fact with an empty ${field}`, () => {
      const facts = [{ ...valid.facts[0]!, [field]: "" }];
      expect(schema().safeParse({ ...valid, facts }).success).toBe(false);
    });
    it(`rejects a fact with a whitespace-only ${field}`, () => {
      const facts = [valid.facts[0]!, { ...valid.facts[1]!, [field]: "   " }];
      expect(schema().safeParse({ ...valid, facts }).success).toBe(false);
    });
  }

  it("the de content entry is valid for the schema", () => {
    expect(schema().safeParse(readFactsEntry()).success).toBe(true);
  });
});

describe("fact band source holds no visitor text (AC4)", () => {
  const headingOf = () => {
    const heading = (ui.de as unknown as { factBand?: { heading?: string } }).factBand?.heading;
    if (!heading) throw new Error("ui.de.factBand.heading is missing");
    return heading;
  };

  for (const file of ["../components/FactBand.astro", "../pages/index.astro"]) {
    it(`${file} contains no fact text and no heading text`, () => {
      const entry = readFactsEntry();
      const facts = entry["facts"] as { value: unknown; label: unknown }[];
      const texts = facts.flatMap((f) => [String(f.value).trim(), String(f.label).trim()]);
      const src = read(file);
      for (const t of texts) expect(src).not.toContain(t);
      expect(src).not.toContain(headingOf());
    });
  }

  it("the heading is a non-empty UI string (AC4)", () => {
    expect(headingOf().trim().length).toBeGreaterThan(0);
  });
});
