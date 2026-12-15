import { describe, expect, it } from "vitest";
import { readEntry } from "../../tests/content";
import { collectionSchemas } from "./collections";
import { createShortEnquirySchema } from "./short-enquiry";

type Json = Record<string, unknown>;

/** A fresh copy of the de entry: the tests change it, never the file. */
function entry(): Json {
  const read = readEntry(new URL("../content/shortEnquiry/de/shortEnquiry.yaml", import.meta.url));
  return structuredClone(read) as Json;
}

const ok = (value: unknown) => createShortEnquirySchema().safeParse(value).success;

describe("short enquiry content schema (AC2)", () => {
  it("accepts the de content entry (AC2)", () => {
    const result = createShortEnquirySchema().safeParse(entry());
    expect(result.error?.issues ?? []).toEqual([]);
  });

  it("is registered as the shortEnquiry collection (AC2)", () => {
    expect(Object.keys(collectionSchemas("development"))).toContain("shortEnquiry");
  });

  for (const key of ["heading", "intro", "submit", "note"] as const) {
    it(`rejects a missing ${key} (AC2)`, () => {
      const { [key]: _omitted, ...rest } = entry();
      expect(ok(rest)).toBe(false);
    });

    it(`rejects an empty or whitespace-only ${key} (AC2)`, () => {
      for (const blank of ["", "   "]) {
        expect(ok({ ...entry(), [key]: blank }), JSON.stringify(blank)).toBe(false);
      }
    });
  }
});
