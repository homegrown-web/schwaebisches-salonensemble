import { readFileSync } from "node:fs";
import type { z } from "astro/zod";
import { describe, expect, it } from "vitest";
import { readEntry } from "../../tests/content";
import { PLACEHOLDER } from "../build/placeholders";
import { collectionSchemas } from "./collections";
import { createFrameSchema } from "./frame";

const schema = () => createFrameSchema();

const fact = { term: "term", value: "value" };
const step = { title: "title", text: "text" };
const valid = {
  draft: true,
  eyebrow: "eyebrow",
  heading: "heading",
  facts: [fact, { term: "other term", value: "other value" }],
  steps: [step, { title: "other title", text: "other text" }],
};

const entryUrl = new URL("../content/frame/de/frame.yaml", import.meta.url);
const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const ok = (value: unknown) => schema().safeParse(value).success;
const withFacts = (facts: unknown[]) => ({ ...valid, facts });
const withSteps = (steps: unknown[]) => ({ ...valid, steps });

describe("frame schema (AC4)", () => {
  it("accepts a complete entry (AC4)", () => {
    expect(ok(valid)).toBe(true);
  });

  it("accepts a single fact and a single step (AC4)", () => {
    expect(ok({ ...valid, facts: [fact], steps: [step] })).toBe(true);
  });

  for (const key of ["draft", "eyebrow", "heading", "facts", "steps"] as const) {
    it(`rejects a missing ${key} (AC4)`, () => {
      const { [key]: _omitted, ...rest } = valid;
      expect(ok(rest)).toBe(false);
    });
  }

  for (const key of ["eyebrow", "heading"] as const) {
    it(`rejects an empty ${key} (AC4)`, () => {
      expect(ok({ ...valid, [key]: "" })).toBe(false);
    });
  }

  it("rejects an empty facts list (AC4)", () => {
    expect(ok(withFacts([]))).toBe(false);
  });

  it("rejects an empty steps list (AC4)", () => {
    expect(ok(withSteps([]))).toBe(false);
  });

  for (const field of ["term", "value"] as const) {
    it(`rejects a fact without ${field} (AC4)`, () => {
      const { [field]: _omitted, ...rest } = fact;
      expect(ok(withFacts([rest]))).toBe(false);
    });
    it(`rejects a fact with an empty ${field} (AC4)`, () => {
      expect(ok(withFacts([{ ...fact, [field]: "" }]))).toBe(false);
    });
  }

  for (const field of ["title", "text"] as const) {
    it(`rejects a step without ${field} (AC4)`, () => {
      const { [field]: _omitted, ...rest } = step;
      expect(ok(withSteps([rest]))).toBe(false);
    });
    it(`rejects a step with an empty ${field} (AC4)`, () => {
      expect(ok(withSteps([{ ...step, [field]: "" }]))).toBe(false);
    });
  }

  it("rejects the placeholder marker in production, accepts it in development (AC4)", () => {
    const marked = withSteps([{ ...step, text: PLACEHOLDER }]);
    const factory = (env: "production" | "development") =>
      (collectionSchemas(env) as unknown as Record<string, () => z.ZodType>)["frame"]!();
    expect(factory("production").safeParse(marked).success).toBe(false);
    expect(factory("development").safeParse(marked).success).toBe(true);
  });

  it("the de content entry is valid for the schema (AC4)", () => {
    expect(schema().safeParse(readEntry(entryUrl)).success).toBe(true);
  });
});

/** Template part of an Astro file without expressions, tags, styles, scripts and comments. */
function visibleTemplateText(source: string): string {
  const parts = source.split(/^---\s*$/m);
  let template = parts.length >= 3 ? parts.slice(2).join("---") : source;
  template = template.replace(/<(style|script)[\s\S]*?<\/\1>/g, "");
  template = template.replace(/<!--[\s\S]*?-->/g, "");
  for (let i = 0; i < 8; i++) template = template.replace(/\{[^{}]*\}/g, "");
  return template.replace(/<[^>]*>/g, " ");
}

describe("frame source holds no visitor text (AC5)", () => {
  const entryTexts = () => {
    const entry = readEntry(entryUrl);
    const facts = entry["facts"] as Record<string, unknown>[];
    const steps = entry["steps"] as Record<string, unknown>[];
    return [
      ...["eyebrow", "heading"].map((k) => String(entry[k]).trim()),
      ...facts.flatMap((f) => ["term", "value"].map((k) => String(f[k]).trim())),
      ...steps.flatMap((s) => ["title", "text"].map((k) => String(s[k]).trim())),
    ];
  };

  for (const file of ["../components/Frame.astro", "../pages/index.astro"]) {
    it(`${file} contains no text from the frame entry (AC5)`, () => {
      const src = read(file);
      const texts = entryTexts();
      expect(texts.length).toBeGreaterThan(0);
      for (const t of texts) expect(src).not.toContain(t);
    });
  }

  it("Frame.astro has no literal words in its template or text attributes (AC5)", () => {
    const src = read("../components/Frame.astro");
    expect(visibleTemplateText(src).match(/\p{L}+/gu) ?? []).toEqual([]);
    expect(src.match(/\b(aria-label|alt|title|placeholder)="[^"{]*\p{L}[^"]*"/gu) ?? []).toEqual(
      [],
    );
  });
});
