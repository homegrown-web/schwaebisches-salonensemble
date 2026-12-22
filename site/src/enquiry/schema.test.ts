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

// Every test above runs on options without `otherOccasion` and `musicStyles`,
// so it also proves that both are optional.
describe("createEnquirySchema with another occasion and music styles (#170)", () => {
  const extended = createEnquirySchema({
    ...options,
    otherOccasion: "sonstiges",
    musicStyles: ["salonmusik", "tanzmusik", "jazz-latin"],
  });
  const other = { ...full, occasion: "sonstiges" };

  it("accepts the other occasion with and without its text, and still rejects an unknown one (#170 AC1)", () => {
    expect(extended.parse({ ...other, occasionOther: "Vereinsjubiläum" })).toMatchObject({
      occasion: "sonstiges",
      occasionOther: "Vereinsjubiläum",
    });
    expect(extended.safeParse(other).success).toBe(true);
    expect(extended.safeParse({ ...other, occasionOther: "" }).success).toBe(true);
    expect(extended.safeParse({ ...full, occasion: "unknown" }).success).toBe(false);
  });

  it("limits the text of the other occasion to 100 characters (#170 AC2)", () => {
    expect(extended.safeParse({ ...other, occasionOther: "x".repeat(100) }).success).toBe(true);
    expect(extended.safeParse({ ...other, occasionOther: "x".repeat(101) }).success).toBe(false);
  });

  it("drops the text of the other occasion when a listed occasion is chosen (#170 AC3)", () => {
    const listed = extended.parse({ ...full, occasionOther: "Vereinsjubiläum" });
    expect(listed.occasion).toBe("hochzeit");
    expect(JSON.stringify(listed)).not.toContain("Vereinsjubiläum");
  });

  it("keeps several known music styles and rejects an unknown one (#170 AC9)", () => {
    const musicStyle = ["salonmusik", "jazz-latin"];
    expect(extended.parse({ ...full, musicStyle })).toMatchObject({ musicStyle });
    const unknown = { ...full, musicStyle: ["salonmusik", "unknown"] };
    expect(extended.safeParse(unknown).success).toBe(false);
  });

  it("accepts an enquiry with no music style chosen (#170 AC9)", () => {
    expect(extended.safeParse(full).success).toBe(true);
    expect(extended.safeParse({ ...full, musicStyle: [] }).success).toBe(true);
  });
});
