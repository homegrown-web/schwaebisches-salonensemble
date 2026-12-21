import { readFileSync } from "node:fs";
import { z } from "astro/zod";
import { describe, expect, it } from "vitest";
import { readEntry } from "../../tests/content";
import { PLACEHOLDER } from "../build/placeholders";
import { ui } from "../i18n/ui";
import { collectionSchemas } from "./collections";
import { createReferencesSchema } from "./references";

const image = () => z.string();
const schema = () => createReferencesSchema(image);

const photo = { image: "a.jpg", alt: "alt", caption: "caption" };
const reference = { occasion: "occasion", place: "place", lineUp: "line-up" };
const valid = {
  draft: true,
  eyebrow: "eyebrow",
  heading: "heading",
  intro: "intro",
  photos: [photo, { ...photo, image: "b.jpg" }],
  references: [reference, { ...reference, occasion: "other" }],
};

const entryUrl = new URL("../content/references/de/references.yaml", import.meta.url);
const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const ok = (value: unknown) => schema().safeParse(value).success;
const withPhotos = (photos: unknown[]) => ({ ...valid, photos });
const withReferences = (references: unknown[]) => ({ ...valid, references });

describe("references schema (AC4)", () => {
  it("accepts a complete entry (AC4)", () => {
    expect(ok(valid)).toBe(true);
  });

  it("accepts a single photo and a single reference (AC4)", () => {
    expect(ok({ ...valid, photos: [photo], references: [reference] })).toBe(true);
  });

  it("accepts an optional focus on a photo (AC4)", () => {
    expect(ok(withPhotos([{ ...photo, focus: "50% 52%" }]))).toBe(true);
  });

  for (const key of ["draft", "eyebrow", "heading", "intro", "photos", "references"] as const) {
    it(`rejects a missing ${key} (AC4)`, () => {
      const { [key]: _omitted, ...rest } = valid;
      expect(ok(rest)).toBe(false);
    });
  }

  for (const key of ["eyebrow", "heading", "intro"] as const) {
    it(`rejects an empty ${key} (AC4)`, () => {
      expect(ok({ ...valid, [key]: "" })).toBe(false);
    });
  }

  it("rejects an empty photos list (AC4)", () => {
    expect(ok(withPhotos([]))).toBe(false);
  });

  it("rejects an empty references list (AC4)", () => {
    expect(ok(withReferences([]))).toBe(false);
  });

  for (const field of Object.keys(photo) as (keyof typeof photo)[]) {
    it(`rejects a photo with a missing ${field} (AC4)`, () => {
      const { [field]: _omitted, ...rest } = photo;
      expect(ok(withPhotos([rest]))).toBe(false);
    });
  }
  for (const field of ["alt", "caption"] as const) {
    it(`rejects a photo with an empty ${field} (AC4)`, () => {
      expect(ok(withPhotos([{ ...photo, [field]: "" }]))).toBe(false);
    });
  }

  for (const field of Object.keys(reference) as (keyof typeof reference)[]) {
    it(`rejects a reference with a missing ${field} (AC4)`, () => {
      const { [field]: _omitted, ...rest } = reference;
      expect(ok(withReferences([rest]))).toBe(false);
    });
    it(`rejects a reference with an empty ${field} (AC4)`, () => {
      expect(ok(withReferences([{ ...reference, [field]: "" }]))).toBe(false);
    });
  }

  it("rejects the placeholder marker in production, accepts it in development (AC4)", () => {
    const marked = withReferences([{ ...reference, place: PLACEHOLDER }]);
    const factory = (env: "production" | "development") =>
      (collectionSchemas(env) as unknown as Record<string, (i: () => z.ZodType) => z.ZodType>)[
        "references"
      ]!(image);
    expect(factory("production").safeParse(marked).success).toBe(false);
    expect(factory("development").safeParse(marked).success).toBe(true);
  });

  it("the de content entry is valid for the schema (AC4)", () => {
    expect(schema().safeParse(readEntry(entryUrl)).success).toBe(true);
  });
});

describe("references source holds no visitor text (AC5)", () => {
  const labels = () => {
    const t = (ui.de as unknown as { references?: Record<string, unknown> }).references;
    if (!t) throw new Error("ui.de.references is missing");
    return t;
  };

  it("the labels are non-empty UI strings (AC5)", () => {
    for (const key of ["occasion", "place", "lineUp"]) {
      const value = labels()[key];
      expect(typeof value).toBe("string");
      expect((value as string).trim().length).toBeGreaterThan(0);
    }
  });

  for (const file of ["../components/References.astro", "../pages/index.astro"]) {
    it(`${file} contains no entry text and no label text (AC5)`, () => {
      const entry = readEntry(entryUrl);
      const photos = entry["photos"] as Record<string, unknown>[];
      const refs = entry["references"] as Record<string, unknown>[];
      const texts = [
        ...["eyebrow", "heading", "intro"].map((k) => String(entry[k]).trim()),
        ...photos.flatMap((p) => ["alt", "caption"].map((k) => String(p[k]).trim())),
        ...refs.flatMap((r) => ["occasion", "place", "lineUp"].map((k) => String(r[k]).trim())),
      ];
      const src = read(file);
      for (const t of texts) expect(src).not.toContain(t);
      for (const key of ["occasion", "place", "lineUp"]) {
        expect(src).not.toContain(labels()[key] as string);
      }
    });
  }
});

// A photo without credit is accepted by "accepts a complete entry".
describe("photo credit (#176 AC4)", () => {
  it("accepts a credit on a photo and keeps it (#176 AC4)", () => {
    const result = schema().safeParse(withPhotos([{ ...photo, credit: "Photographer" }, photo]));
    expect(result.success).toBe(true);
    expect(result.data?.photos[0]).toMatchObject({ credit: "Photographer" });
  });

  for (const credit of ["", "   "]) {
    it(`rejects photo credit ${JSON.stringify(credit)} (#176 AC4)`, () => {
      expect(ok(withPhotos([{ ...photo, credit }]))).toBe(false);
    });
  }
});
