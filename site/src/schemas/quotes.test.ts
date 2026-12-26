import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readEntry } from "../../tests/content";
import { createQuotesSchema } from "./quotes";

const schema = () => createQuotesSchema();

const quote = { text: "text", source: "source", detail: "detail" };
const valid = {
  draft: true,
  eyebrow: "eyebrow",
  heading: "heading",
  quotes: [quote, { ...quote, text: "other" }],
};

const entryUrl = new URL("../content/quotes/de/quotes.yaml", import.meta.url);
const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const ok = (value: unknown) => schema().safeParse(value).success;
const withQuotes = (quotes: unknown[]) => ({ ...valid, quotes });

describe("quotes schema (AC3)", () => {
  it("accepts a complete entry (AC3)", () => {
    expect(ok(valid)).toBe(true);
  });

  it("accepts a single quote (AC3)", () => {
    expect(ok(withQuotes([quote]))).toBe(true);
  });

  it("accepts a quote without detail (AC3)", () => {
    const { detail: _omitted, ...rest } = quote;
    expect(ok(withQuotes([rest]))).toBe(true);
  });

  for (const key of ["draft", "eyebrow", "heading", "quotes"] as const) {
    it(`rejects a missing ${key} (AC3)`, () => {
      const { [key]: _omitted, ...rest } = valid;
      expect(ok(rest)).toBe(false);
    });
  }

  it("rejects an empty quotes list (AC3)", () => {
    expect(ok(withQuotes([]))).toBe(false);
  });

  for (const field of ["text", "source"] as const) {
    it(`rejects a quote with a missing ${field} (AC3)`, () => {
      const { [field]: _omitted, ...rest } = quote;
      expect(ok(withQuotes([rest]))).toBe(false);
    });
    it(`rejects a quote with an empty ${field} (AC3)`, () => {
      expect(ok(withQuotes([{ ...quote, [field]: "" }]))).toBe(false);
    });
    it(`rejects a quote with a whitespace-only ${field} (AC3)`, () => {
      expect(ok(withQuotes([{ ...quote, [field]: "   " }]))).toBe(false);
    });
  }

  it("the de content entry is valid for the schema (AC3)", () => {
    expect(schema().safeParse(readEntry(entryUrl)).success).toBe(true);
  });
});

describe("quotes source holds no visitor text (AC4)", () => {
  for (const file of ["../components/Quotes.astro", "../pages/index.astro"]) {
    it(`${file} contains no entry text (AC4)`, () => {
      const entry = readEntry(entryUrl);
      const list = entry["quotes"] as Record<string, unknown>[];
      const texts = [
        ...["eyebrow", "heading"].map((k) => String(entry[k]).trim()),
        ...list.flatMap((q) =>
          ["text", "source", "detail"].flatMap((k) => (q[k] == null ? [] : [String(q[k]).trim()])),
        ),
      ];
      const src = read(file);
      for (const t of texts) expect(src).not.toContain(t);
    });
  }
});
