import { describe, expect, it } from "vitest";
import { parseFlatYaml, text } from "./content";

describe("parseFlatYaml", () => {
  it("reads quoted, plain and boolean values and skips comments", () => {
    const entry = parseFlatYaml(
      [
        "# comment",
        "draft: false",
        'heading: "Ein Abend, der \\"nachklingt\\""',
        "lead: 'It''s late'",
        "",
        'actionHref: "#anfrage"',
        "image: ../../../assets/hero/hero-3.jpeg",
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

  it.each([
    "list:\n  - a",
    "  nested: x",
    "block: |",
    "empty:",
    "bad: 'open",
    "href: #x",
    "a: b # c",
  ])("refuses YAML it does not read: %j", (yaml) => {
    expect(() => parseFlatYaml(yaml)).toThrow();
  });
});

describe("text", () => {
  it("returns a string field and throws for missing or boolean fields", () => {
    const entry = parseFlatYaml('a: "x"\nb: true');
    expect(text(entry, "a")).toBe("x");
    expect(() => text(entry, "b")).toThrow();
    expect(() => text(entry, "c")).toThrow();
  });
});
