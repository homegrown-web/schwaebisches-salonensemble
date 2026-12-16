import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hardCodedLabels } from "../../tests/strip-comments";
import { ui } from "./ui";

describe("ui.de.header (AC7)", () => {
  it("has at least seven entries, each a non-empty string (#35 AC1)", () => {
    const values = Object.values(ui.de.header as Record<string, unknown>);
    expect(values.length).toBeGreaterThanOrEqual(7);
    for (const v of values) {
      expect(typeof v).toBe("string");
      expect((v as string).trim()).not.toBe("");
    }
  });

  it("is not hard-coded in the component or layout source, comments aside (#35 AC2)", () => {
    const files = ["../components/SiteHeader.astro", "../layouts/Base.astro"].map((f) =>
      readFileSync(new URL(f, import.meta.url), "utf8"),
    );
    const strings = Object.values(ui.de.header).filter((v): v is string => typeof v === "string");
    expect(strings.length).toBeGreaterThanOrEqual(7);
    for (const source of files) expect(hardCodedLabels(source, strings)).toEqual([]);
  });
});
