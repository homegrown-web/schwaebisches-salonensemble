import { z } from "astro/zod";
import { describe, expect, it } from "vitest";
import { createEnsembleSchema } from "./ensemble";

const schema = createEnsembleSchema(() => z.string());

const valid = {
  draft: true,
  eyebrow: "Eyebrow",
  heading: "Heading",
  intro: "Intro text.",
  image: "group.jpg",
  imageAlt: "Alt text",
  actionLabel: "Label",
  members: [
    { name: "A. Member", role: "Violin", website: "https://example.org/a" },
    { name: "B. Member", role: "Piano" },
  ],
};

describe("ensemble schema (AC5)", () => {
  it("accepts a valid entry (AC5)", () => {
    expect(schema.safeParse(valid).success).toBe(true);
  });

  for (const field of [
    "eyebrow",
    "heading",
    "intro",
    "image",
    "imageAlt",
    "actionLabel",
    "draft",
  ] as const) {
    it(`rejects a missing ${field} (AC5)`, () => {
      const { [field]: _omitted, ...rest } = valid;
      expect(schema.safeParse(rest).success).toBe(false);
    });
  }

  it("rejects an empty members list (AC5)", () => {
    expect(schema.safeParse({ ...valid, members: [] }).success).toBe(false);
  });

  it("rejects missing members (AC5)", () => {
    const { members: _m, ...rest } = valid;
    expect(schema.safeParse(rest).success).toBe(false);
  });

  for (const field of ["name", "role"] as const) {
    it(`rejects a member without ${field} (AC5)`, () => {
      const member = { name: "X", role: "Y" };
      const { [field]: _omitted, ...broken } = member;
      expect(schema.safeParse({ ...valid, members: [broken] }).success).toBe(false);
    });
  }

  it("accepts a member without website (AC5)", () => {
    expect(schema.safeParse({ ...valid, members: [{ name: "X", role: "Y" }] }).success).toBe(true);
  });

  for (const website of ["http://example.org/", "example.org", "mailto:a@b.de", ""]) {
    it(`rejects website ${JSON.stringify(website)} (AC5)`, () => {
      const members = [{ name: "X", role: "Y", website }];
      expect(schema.safeParse({ ...valid, members }).success).toBe(false);
    });
  }
});

// A member without focus is accepted by "accepts a member without website".
describe("member focus (#163 AC1)", () => {
  it("accepts a member with a focus and keeps it (#163 AC1)", () => {
    const members = [{ name: "X", role: "Y", focus: "Z" }];
    const result = schema.safeParse({ ...valid, members });
    expect(result.success).toBe(true);
    expect(result.data?.members[0]).toMatchObject({ focus: "Z" });
  });

  for (const focus of ["", "   "]) {
    it(`rejects focus ${JSON.stringify(focus)} (#163 AC1)`, () => {
      const members = [{ name: "X", role: "Y", focus }];
      expect(schema.safeParse({ ...valid, members }).success).toBe(false);
    });
  }
});

// A photo without credit is accepted by "accepts a valid entry".
describe("photo credit (#176 AC4)", () => {
  it("accepts a credit on the group photo and keeps it (#176 AC4)", () => {
    const result = schema.safeParse({ ...valid, credit: "Photographer" });
    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({ credit: "Photographer" });
  });

  for (const credit of ["", "   "]) {
    it(`rejects credit ${JSON.stringify(credit)} (#176 AC4)`, () => {
      expect(schema.safeParse({ ...valid, credit }).success).toBe(false);
    });
  }
});
