import { z } from "astro/zod";
import { describe, expect, it } from "vitest";
import { readEntry } from "../../tests/content";
import { createListenSchema } from "./listen";

const schema = createListenSchema(() => z.string(), "development");

type Rec = Record<string, unknown>;
// The real entry is the valid input; mutations are derived from it.
const entry = (): Rec =>
  structuredClone(readEntry(new URL("../content/listen/de/listen.yaml", import.meta.url)) as Rec);
const programmes = (e: Rec) => e["programmes"] as Rec;
const items = (e: Rec) => programmes(e)["items"] as Rec[];
const works = (e: Rec, i = 0) => items(e)[i]!["works"] as Rec[];
const withoutKey = (o: Rec, key: string) => {
  const { [key]: _omitted, ...rest } = o;
  return rest;
};

describe("listen schema, programmes (AC2)", () => {
  it("accepts the content entry (AC2)", () => {
    const result = schema.safeParse(entry());
    expect(result.error?.issues ?? []).toEqual([]);
    expect(result.success).toBe(true);
  });

  it("rejects an entry without programmes (AC2)", () => {
    expect(schema.safeParse(withoutKey(entry(), "programmes")).success).toBe(false);
  });

  it("rejects a missing or empty group heading (AC2)", () => {
    const missing = entry();
    missing["programmes"] = withoutKey(programmes(missing), "heading");
    expect(schema.safeParse(missing).success).toBe(false);
    for (const value of ["", "   "]) {
      const e = entry();
      programmes(e)["heading"] = value;
      expect(schema.safeParse(e).success).toBe(false);
    }
  });

  it("rejects a group with no programme (AC2)", () => {
    const empty = entry();
    programmes(empty)["items"] = [];
    expect(schema.safeParse(empty).success).toBe(false);
    const missing = entry();
    missing["programmes"] = withoutKey(programmes(missing), "items");
    expect(schema.safeParse(missing).success).toBe(false);
  });

  for (const field of ["title", "description", "closing"]) {
    it(`rejects a programme with a missing or empty ${field} (AC2)`, () => {
      const missing = entry();
      items(missing)[0] = withoutKey(items(missing)[0]!, field);
      expect(schema.safeParse(missing).success).toBe(false);
      const blank = entry();
      items(blank)[0]![field] = "  ";
      expect(schema.safeParse(blank).success).toBe(false);
    });
  }

  it("rejects a programme with no works (AC2)", () => {
    const empty = entry();
    items(empty)[0]!["works"] = [];
    expect(schema.safeParse(empty).success).toBe(false);
    const missing = entry();
    items(missing)[0] = withoutKey(items(missing)[0]!, "works");
    expect(schema.safeParse(missing).success).toBe(false);
  });

  for (const field of ["title", "composer"]) {
    it(`rejects a work with a missing or empty ${field} (AC2)`, () => {
      const missing = entry();
      works(missing)[0] = withoutKey(works(missing)[0]!, field);
      expect(schema.safeParse(missing).success).toBe(false);
      const blank = entry();
      works(blank)[0]![field] = " ";
      expect(schema.safeParse(blank).success).toBe(false);
    });
  }
});
