import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readEntry } from "../../tests/content";
import { ui } from "../i18n/ui";
import { createOccasionsSchema } from "./occasions";

const schema = () => createOccasionsSchema();

const occasion = {
  slug: "first-one",
  kind: "kind",
  title: "title",
  description: "description",
  lineUp: "line-up",
  duration: "duration",
  action: "action",
};
const anyOccasion = {
  kind: "any kind",
  title: "any title",
  description: "any description",
  action: "any action",
};
const valid = {
  draft: true,
  eyebrow: "eyebrow",
  heading: "heading",
  intro: "intro",
  footnote: "footnote",
  occasions: [occasion, { ...occasion, slug: "second-2" }],
  anyOccasion,
};

const entryUrl = new URL("../content/occasions/de/occasions.yaml", import.meta.url);
const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const ok = (value: unknown) => schema().safeParse(value).success;
const withOccasions = (occasions: unknown[]) => ({ ...valid, occasions });

describe("occasions schema (AC4)", () => {
  it("accepts a complete entry (AC4)", () => {
    expect(ok(valid)).toBe(true);
  });

  it("accepts a single occasion (AC4)", () => {
    expect(ok(withOccasions([occasion]))).toBe(true);
  });

  for (const key of ["draft", "eyebrow", "heading", "intro", "footnote", "occasions"] as const) {
    it(`rejects a missing ${key} (AC4)`, () => {
      const { [key]: _omitted, ...rest } = valid;
      expect(ok(rest)).toBe(false);
    });
  }

  for (const key of ["eyebrow", "heading", "intro", "footnote"] as const) {
    it(`rejects an empty or blank ${key} (AC4)`, () => {
      expect(ok({ ...valid, [key]: "" })).toBe(false);
      expect(ok({ ...valid, [key]: "   " })).toBe(false);
    });
  }

  it("rejects an empty occasions list (AC4)", () => {
    expect(ok(withOccasions([]))).toBe(false);
  });

  for (const field of Object.keys(occasion) as (keyof typeof occasion)[]) {
    it(`rejects an occasion with a missing ${field} (AC4)`, () => {
      const { [field]: _omitted, ...rest } = occasion;
      expect(ok(withOccasions([rest]))).toBe(false);
    });
    it(`rejects an occasion with an empty ${field} (AC4)`, () => {
      expect(ok(withOccasions([{ ...occasion, [field]: "" }]))).toBe(false);
    });
    it(`rejects an occasion with a whitespace-only ${field} (AC4)`, () => {
      expect(ok(withOccasions([{ ...occasion, [field]: "   " }]))).toBe(false);
    });
  }

  for (const [name, slug] of [
    ["uppercase", "Hochzeit"],
    ["umlaut", "feier-für"],
    ["space", "gala dinner"],
    ["leading hyphen", "-gala"],
    ["trailing hyphen", "gala-"],
    ["underscore", "gala_dinner"],
  ]) {
    it(`rejects a slug with ${name} (AC4)`, () => {
      expect(ok(withOccasions([{ ...occasion, slug }]))).toBe(false);
    });
  }

  it("rejects duplicate slugs (AC4)", () => {
    expect(ok(withOccasions([occasion, { ...occasion, title: "other" }]))).toBe(false);
  });

  it("the de content entry is valid for the schema (AC4)", () => {
    expect(schema().safeParse(readEntry(entryUrl)).success).toBe(true);
  });
});

describe("occasions schema: examples without fee, one card for any occasion (#157)", () => {
  it("rejects an occasion with a fee field (#157 AC1)", () => {
    expect(ok(withOccasions([{ ...occasion, fee: "900 €" }]))).toBe(false);
  });

  it("rejects an entry without anyOccasion (#157 AC2)", () => {
    const { anyOccasion: _omitted, ...rest } = valid;
    expect(ok(rest)).toBe(false);
  });

  for (const field of Object.keys(anyOccasion) as (keyof typeof anyOccasion)[]) {
    it(`rejects anyOccasion with a missing, empty or blank ${field} (#157 AC2)`, () => {
      const { [field]: _omitted, ...rest } = anyOccasion;
      expect(ok({ ...valid, anyOccasion: rest })).toBe(false);
      expect(ok({ ...valid, anyOccasion: { ...anyOccasion, [field]: "" } })).toBe(false);
      expect(ok({ ...valid, anyOccasion: { ...anyOccasion, [field]: "   " } })).toBe(false);
    });
  }
});

describe("occasions source holds no visitor text (AC5)", () => {
  const terms = () => {
    const t = (ui.de as unknown as { occasions?: Record<string, unknown> }).occasions;
    if (!t) throw new Error("ui.de.occasions is missing");
    return t;
  };

  it("the description list terms are non-empty UI strings (AC5)", () => {
    for (const key of ["lineUp", "duration"]) {
      const value = terms()[key];
      expect(typeof value).toBe("string");
      expect((value as string).trim().length).toBeGreaterThan(0);
    }
  });

  for (const file of ["../components/Occasions.astro", "../pages/index.astro"]) {
    it(`${file} contains no entry text and no term text (AC5)`, () => {
      const entry = readEntry(entryUrl);
      const list = entry["occasions"] as Record<string, unknown>[];
      const any = entry["anyOccasion"] as Record<string, unknown> | undefined;
      if (!any) throw new Error("the entry has no anyOccasion");
      const texts = [
        ...["eyebrow", "heading", "intro", "footnote"].map((k) => String(entry[k]).trim()),
        ...list.flatMap((o) =>
          ["kind", "title", "description", "lineUp", "duration", "action"].map((k) =>
            String(o[k]).trim(),
          ),
        ),
        ...["kind", "title", "description", "action"].map((k) => String(any[k]).trim()),
      ];
      const src = read(file);
      for (const t of texts) expect(src).not.toContain(t);
      for (const key of ["lineUp", "duration"]) {
        expect(src).not.toContain(terms()[key] as string);
      }
    });
  }
});
