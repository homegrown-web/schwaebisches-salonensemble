import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hardCodedLabels } from "../../tests/strip-comments";
import { ui } from "./ui";

describe("ui.de.header (AC7)", () => {
  it("is not hard-coded in the component or layout source, comments aside (#35 AC2)", () => {
    const files = ["../components/SiteHeader.astro", "../layouts/Base.astro"].map((f) =>
      readFileSync(new URL(f, import.meta.url), "utf8"),
    );
    const strings = Object.values(ui.de.header).filter((v): v is string => typeof v === "string");
    expect(strings.length).toBeGreaterThanOrEqual(7);
    for (const source of files) expect(hardCodedLabels(source, strings)).toEqual([]);
  });
});
