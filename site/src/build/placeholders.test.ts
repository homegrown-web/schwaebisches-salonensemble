import { z } from "astro/zod";
import { describe, expect, it } from "vitest";
import { PLACEHOLDER, buildEnvFrom, findPlaceholders, guardPlaceholders } from "./placeholders";

describe("PLACEHOLDER (AC5)", () => {
  it("is the [PLACEHOLDER] marker", () => {
    expect(PLACEHOLDER).toBe("[PLACEHOLDER]");
  });
});

describe("buildEnvFrom (AC5)", () => {
  it("is production only for SITE_ENV=production", () => {
    expect(buildEnvFrom({ SITE_ENV: "production" })).toBe("production");
  });

  it.each([
    {},
    { SITE_ENV: undefined },
    { SITE_ENV: "" },
    { SITE_ENV: "dev" },
    { SITE_ENV: "Production " },
  ])("is development for %j", (env) => {
    expect(buildEnvFrom(env)).toBe("development");
  });
});

describe("findPlaceholders (AC5)", () => {
  it("returns the path of every string containing the marker, in nested objects and arrays", () => {
    const value = {
      a: "fine",
      video: `${PLACEHOLDER}`,
      recordings: [
        { title: "x", audio: `${PLACEHOLDER}` },
        { title: "y", audio: "ok.mp3" },
        { title: "z", audio: `prefix ${PLACEHOLDER} suffix` },
      ],
    };
    expect([...findPlaceholders(value)].sort()).toEqual(
      ["recordings.0.audio", "recordings.2.audio", "video"].sort(),
    );
  });

  it("returns nothing when no string contains the marker", () => {
    expect(findPlaceholders({ a: ["b", { c: 1, d: null }], e: true })).toEqual([]);
    expect(findPlaceholders("plain")).toEqual([]);
    expect(findPlaceholders(undefined)).toEqual([]);
  });
});

describe("guardPlaceholders (AC5)", () => {
  const schema = z.object({
    id: z.string(),
    items: z.array(z.object({ file: z.string() })),
  });
  const withPlaceholders = {
    id: PLACEHOLDER,
    items: [{ file: PLACEHOLDER }, { file: "ok.mp3" }],
  };

  it("fails in production with one issue per placeholder path", () => {
    const result = guardPlaceholders(schema, "production").safeParse(withPlaceholders);
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((i) => i.path.join("."));
      expect(paths.sort()).toEqual(["id", "items.0.file"]);
    }
  });

  it("accepts input without placeholders in production", () => {
    const ok = { id: "abc", items: [{ file: "ok.mp3" }] };
    expect(guardPlaceholders(schema, "production").safeParse(ok).success).toBe(true);
  });

  it("behaves like the input schema in development", () => {
    const guarded = guardPlaceholders(schema, "development");
    expect(guarded.safeParse(withPlaceholders).success).toBe(true);
    expect(guarded.safeParse({ id: 1, items: [] }).success).toBe(false);
  });
});
