import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ui } from "./ui";

const labelKeys = Object.keys(ui.de.header).filter((k) => !["skipLink", "navLabel"].includes(k));

describe("ui.de.header (AC7)", () => {
  it("has a skip link, a nav name and five non-empty link labels", () => {
    const h = ui.de.header as Record<string, unknown>;
    expect(String(h["skipLink"]).trim()).not.toBe("");
    expect(String(h["navLabel"]).trim()).not.toBe("");
    const labels = Object.values(h).filter((v) => typeof v === "string");
    expect(labels.length).toBeGreaterThanOrEqual(7);
    for (const v of labels) expect((v as string).trim()).not.toBe("");
    expect(labelKeys.length + 2).toBeGreaterThanOrEqual(7);
  });

  it("is not hard-coded in the component or layout source", () => {
    const files = ["../components/SiteHeader.astro", "../layouts/Base.astro"].map((f) =>
      readFileSync(new URL(f, import.meta.url), "utf8"),
    );
    const strings = Object.values(ui.de.header).filter((v): v is string => typeof v === "string");
    expect(strings.length).toBeGreaterThanOrEqual(7);
    for (const source of files) for (const s of strings) expect(source).not.toContain(s);
  });
});
