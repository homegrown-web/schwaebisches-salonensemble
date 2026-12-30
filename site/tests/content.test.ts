import { describe, expect, it } from "vitest";
import { parseEntry, text } from "./content";

describe("parseEntry", () => {
  it("reads quoted, plain and boolean values and skips comments", () => {
    const entry = parseEntry(
      [
        "# comment",
        "draft: false",
        'heading: "Ein Abend, der \\"nachklingt\\""',
        "lead: 'It''s late'",
        "",
        'actionHref: "#anfrage"',
        "image: ../../../assets/hero/hero-3.jpeg # trailing comment",
      ].join("\n"),
    );
    expect(entry).toEqual({
      draft: false,
      heading: 'Ein Abend, der "nachklingt"',
      lead: "It's late",
      actionHref: "#anfrage",
      image: "../../../assets/hero/hero-3.jpeg",
    });
  });

  it("reads multi-line values the authors may write", () => {
    const entry = parseEntry(
      [
        "lead: >-",
        "  Zeitlose Klassiker",
        "  und Melodien",
        'heading: "Ein Abend,',
        '  der nachklingt"',
        "note: |",
        "  line one",
        "  line two",
      ].join("\n"),
    );
    expect(entry).toEqual({
      lead: "Zeitlose Klassiker und Melodien",
      heading: "Ein Abend, der nachklingt",
      note: "line one\nline two\n",
    });
  });

  it.each(["- a\n- b", "just text", ""])("refuses a document that is not a mapping: %j", (yaml) => {
    expect(() => parseEntry(yaml)).toThrow();
  });
});

describe("text", () => {
  it("returns a string field and throws for missing or boolean fields", () => {
    const entry = parseEntry('a: "x"\nb: true');
    expect(text(entry, "a")).toBe("x");
    expect(() => text(entry, "b")).toThrow();
    expect(() => text(entry, "c")).toThrow();
  });
});
