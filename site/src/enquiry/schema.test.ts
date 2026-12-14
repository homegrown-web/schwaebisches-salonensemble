// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { ENQUIRY_LIMITS, createEnquirySchema, type EnquiryOptions } from "./schema";

const options: EnquiryOptions = {
  occasions: ["hochzeit", "konzert"],
  budgets: ["klein", "gross"],
  lineUps: ["duo", "trio"],
  locales: ["de", "en"],
};
const schema = createEnquirySchema(options);

const full = {
  kind: "full",
  locale: "de",
  occasion: "hochzeit",
  date: "12. Juni 2027",
  place: "Stuttgart",
  name: "Erika Muster",
  email: "erika@example.org",
  guests: "80",
  budget: "klein",
  lineUp: "duo",
  message: "Wir freuen uns.",
};
const short = {
  kind: "short",
  locale: "de",
  occasion: "konzert",
  date: "Herbst 2027",
  place: "Tübingen",
  email: "erika@example.org",
};

const without = (input: Record<string, string>, key: string) =>
  Object.fromEntries(Object.entries(input).filter(([k]) => k !== key));

describe("createEnquirySchema", () => {
  it("accepts a valid full enquiry (AC2)", () => {
    expect(schema.safeParse(full).success).toBe(true);
  });

  it("accepts a valid short enquiry (AC2)", () => {
    expect(schema.safeParse(short).success).toBe(true);
  });

  it("accepts a full enquiry without its optional fields (AC2)", () => {
    const minimal = ["guests", "budget", "lineUp", "message"].reduce(without, full);
    expect(schema.safeParse(minimal).success).toBe(true);
  });

  it.each(["occasion", "date", "place", "name", "email"])(
    "rejects a full enquiry without %s (AC2)",
    (field) => {
      expect(schema.safeParse(without(full, field)).success).toBe(false);
    },
  );

  it.each(["occasion", "date", "place", "email"])(
    "rejects a short enquiry without %s (AC2)",
    (field) => {
      expect(schema.safeParse(without(short, field)).success).toBe(false);
    },
  );

  it("rejects an invalid email (AC2)", () => {
    expect(schema.safeParse({ ...full, email: "not-an-email" }).success).toBe(false);
    expect(schema.safeParse({ ...short, email: "erika@" }).success).toBe(false);
  });

  it.each(Object.entries(ENQUIRY_LIMITS))(
    "rejects a full enquiry whose %s is over %i characters (AC2)",
    (field, limit) => {
      const value = field === "email" ? `a@${"b".repeat(limit)}.de` : "x".repeat(limit + 1);
      expect(schema.safeParse({ ...full, [field]: value }).success).toBe(false);
    },
  );

  it.each(["date", "place", "guests", "message"] as const)(
    "accepts %s at exactly its limit (AC2)",
    (field) => {
      const value = "x".repeat(ENQUIRY_LIMITS[field]);
      expect(schema.safeParse({ ...full, [field]: value }).success).toBe(true);
    },
  );

  it.each([
    ["occasion", "unknown"],
    ["budget", "unknown"],
    ["lineUp", "unknown"],
    ["locale", "xx"],
  ])("rejects an unknown %s (AC2)", (field, value) => {
    expect(schema.safeParse({ ...full, [field]: value }).success).toBe(false);
  });

  it("rejects an unknown occasion on the short form (AC2)", () => {
    expect(schema.safeParse({ ...short, occasion: "unknown" }).success).toBe(false);
  });
});
