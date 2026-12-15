import { describe, expect, it } from "vitest";
import { readEntry } from "../../tests/content";
import { createFooterSchema } from "./footer";

const schema = createFooterSchema();

const valid = { draft: true, claim: ["Erste Zeile", "Zweite Zeile"], credits: "Fotos: Beispiel *" };

describe("footer schema (AC1)", () => {
  it("accepts a complete entry", () => {
    expect(schema.safeParse(valid).success).toBe(true);
  });

  it("accepts a claim of one line", () => {
    expect(schema.safeParse({ ...valid, claim: ["Eine Zeile"] }).success).toBe(true);
  });

  it("rejects a missing draft", () => {
    const { draft: _draft, ...rest } = valid;
    expect(schema.safeParse(rest).success).toBe(false);
  });

  it("rejects a missing claim and an empty claim list", () => {
    const { claim: _claim, ...rest } = valid;
    expect(schema.safeParse(rest).success).toBe(false);
    expect(schema.safeParse({ ...valid, claim: [] }).success).toBe(false);
  });

  it("rejects an empty or whitespace-only claim line", () => {
    expect(schema.safeParse({ ...valid, claim: ["Text", ""] }).success).toBe(false);
    expect(schema.safeParse({ ...valid, claim: ["Text", "   "] }).success).toBe(false);
  });

  it("rejects missing, empty and whitespace-only credits", () => {
    const { credits: _credits, ...rest } = valid;
    expect(schema.safeParse(rest).success).toBe(false);
    expect(schema.safeParse({ ...valid, credits: "" }).success).toBe(false);
    expect(schema.safeParse({ ...valid, credits: "  \n " }).success).toBe(false);
  });

  it("accepts the de content entry", () => {
    const entry = readEntry(new URL("../content/footer/de/footer.yaml", import.meta.url));
    const result = schema.safeParse(entry);
    expect(result.error?.issues ?? []).toEqual([]);
  });
});
