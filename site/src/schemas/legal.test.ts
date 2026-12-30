import { describe, expect, it } from "vitest";
import { readEntry } from "../../tests/content";
import { PLACEHOLDER } from "../build/placeholders";
import { createLegalSchema } from "./legal";

const dev = createLegalSchema("development");
const prod = createLegalSchema("production");

const valid = {
  draft: true,
  title: "Titel",
  sections: [
    { heading: "Überschrift", paragraphs: ["Absatz eins", "Absatz zwei"] },
    { paragraphs: ["Abschnitt ohne Überschrift"] },
  ],
};

describe("legal schema (AC2)", () => {
  it("accepts an entry with and without section headings", () => {
    expect(dev.safeParse(valid).success).toBe(true);
    expect(prod.safeParse(valid).success).toBe(true);
  });

  it("rejects a missing draft", () => {
    const { draft: _draft, ...rest } = valid;
    expect(dev.safeParse(rest).success).toBe(false);
  });

  it("rejects an empty title", () => {
    expect(dev.safeParse({ ...valid, title: "" }).success).toBe(false);
    expect(dev.safeParse({ ...valid, title: "  " }).success).toBe(false);
  });

  it("rejects an entry without sections", () => {
    expect(dev.safeParse({ ...valid, sections: [] }).success).toBe(false);
    const { sections: _sections, ...rest } = valid;
    expect(dev.safeParse(rest).success).toBe(false);
  });

  it("rejects a section without paragraphs", () => {
    expect(dev.safeParse({ ...valid, sections: [{ heading: "H", paragraphs: [] }] }).success).toBe(
      false,
    );
    expect(dev.safeParse({ ...valid, sections: [{ heading: "H" }] }).success).toBe(false);
  });

  it("rejects an empty paragraph", () => {
    expect(dev.safeParse({ ...valid, sections: [{ paragraphs: [" "] }] }).success).toBe(false);
  });

  it("rejects a placeholder in production anywhere in the entry, accepts it in development", () => {
    const variants = [
      { ...valid, title: PLACEHOLDER },
      { ...valid, sections: [{ heading: PLACEHOLDER, paragraphs: ["x"] }] },
      { ...valid, sections: [{ paragraphs: [PLACEHOLDER] }] },
      { ...valid, sections: [{ paragraphs: ["x"] }, { paragraphs: ["a", `b ${PLACEHOLDER}`] }] },
    ];
    for (const v of variants) {
      expect(prod.safeParse(v).success).toBe(false);
      expect(dev.safeParse(v).success).toBe(true);
    }
  });

  for (const name of ["impressum", "datenschutz"]) {
    it(`accepts the de ${name} entry in development`, () => {
      const entry = readEntry(new URL(`../content/legal/de/${name}.yaml`, import.meta.url));
      const result = dev.safeParse(entry);
      expect(result.error?.issues ?? []).toEqual([]);
    });
  }
});
