import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AXE_TAGS, blockingViolations, pagePath } from "./a11y";
import type { A11yException } from "./a11y-exceptions";

type Finding = Parameters<typeof blockingViolations>[0][number];

/** A minimal axe finding; only rule id and impact matter to the gate. */
function finding(id: string, impact: string | null | undefined): Finding {
  return {
    id,
    impact,
    description: "",
    help: "",
    helpUrl: "",
    tags: [],
    nodes: [],
  } as unknown as Finding;
}

function exception(rule: string, page: string): A11yException {
  return { rule, page, reason: "test", issue: "https://example.org/issues/1" };
}

const ids = (findings: readonly Finding[]) => findings.map((f) => f.id);

describe("blockingViolations", () => {
  it("keeps critical and serious findings and drops moderate, minor and those without impact (AC3)", () => {
    const findings = [
      finding("a", "critical"),
      finding("b", "serious"),
      finding("c", "moderate"),
      finding("d", "minor"),
      finding("e", null),
      finding("f", undefined),
    ];
    expect(ids(blockingViolations(findings, "/", []))).toEqual(["a", "b"]);
  });

  it("drops a finding only when an exception matches both its rule and the page (AC3)", () => {
    const findings = [finding("color-contrast", "serious"), finding("image-alt", "critical")];
    const exceptions = [exception("color-contrast", "/"), exception("image-alt", "/en/")];
    expect(ids(blockingViolations(findings, "/", exceptions))).toEqual(["image-alt"]);
    expect(ids(blockingViolations(findings, "/en/", exceptions))).toEqual(["color-contrast"]);
    expect(ids(blockingViolations(findings, "/impressum", exceptions))).toEqual([
      "color-contrast",
      "image-alt",
    ]);
  });

  it("applies a page's exception to a state after an interaction on that page (AC3)", () => {
    const findings = [finding("color-contrast", "serious")];
    const exceptions = [exception("color-contrast", "/")];
    const afterInteraction = pagePath("http://localhost:4321/?sent=1#anfrage");
    expect(blockingViolations(findings, afterInteraction, exceptions)).toEqual([]);
  });
});

describe("pagePath", () => {
  it("gives the same key for the same page with or without query or hash (AC3)", () => {
    const base = pagePath("http://localhost:4321/en/");
    expect(pagePath("http://localhost:4321/en/?x=1")).toBe(base);
    expect(pagePath("http://localhost:4321/en/#top")).toBe(base);
    expect(pagePath("http://localhost:4321/en/?x=1#top")).toBe(base);
  });

  it("gives different keys for different pages (AC3)", () => {
    expect(pagePath("http://localhost:4321/")).not.toBe(pagePath("http://localhost:4321/en/"));
  });

  it("uses the built page's path, as a11y-exceptions.ts names pages (AC3)", () => {
    expect(pagePath("http://localhost:4321/")).toBe("/");
    expect(pagePath("http://localhost:4321/en/?x=1#top")).toBe("/en/");
  });
});

describe("AXE_TAGS", () => {
  it("are exactly the WCAG 2.2 AA tags named in docs/reference.md (AC3)", () => {
    const reference = readFileSync(new URL("../../docs/reference.md", import.meta.url), "utf8");
    const section = reference.split(/^## /m).find((s) => s.startsWith("Accessibility"));
    expect(section, "docs/reference.md has an Accessibility section").toBeDefined();
    const documented = [...new Set(section!.match(/(?<=`)wcag[0-9a-z]+(?=`)/g) ?? [])];
    expect(documented.length).toBeGreaterThan(0);
    expect([...AXE_TAGS].sort()).toEqual(documented.sort());
  });
});
