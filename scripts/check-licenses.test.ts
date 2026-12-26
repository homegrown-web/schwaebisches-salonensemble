import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findViolations, loadPolicy } from "./check-licenses.mjs";

type Entry =
  | { id: string; basis: "blue-oak"; rating?: string }
  | { id: string; basis?: string; reason?: string };

function policyJson(
  licenses: Entry[],
  reviewed: { package: string; reason: string; date: string }[] = [],
): unknown {
  return { blueOakListVersion: "1.0.0", adr: "0000", licenses, reviewed };
}

const basicPolicy = () =>
  loadPolicy(
    policyJson([
      { id: "MIT", basis: "blue-oak", rating: "Model" },
      { id: "Apache-2.0", basis: "blue-oak", rating: "Gold" },
      { id: "ISC", basis: "blue-oak", rating: "Bronze" },
    ]),
  );

const pkg = (name: string, versions = ["1.0.0"]) => ({ name, versions });

describe("loadPolicy", () => {
  it("accepts blue-oak and reason entries (AC1)", () => {
    expect(() =>
      loadPolicy(
        policyJson([
          { id: "MIT", basis: "blue-oak", rating: "Model" },
          { id: "CC0-1.0", basis: "reason", reason: "Public domain dedication" },
        ]),
      ),
    ).not.toThrow();
  });

  it("throws for an entry without basis (AC1)", () => {
    expect(() => loadPolicy(policyJson([{ id: "MIT" }]))).toThrow();
  });

  it("throws for a blue-oak entry without a rating (AC1)", () => {
    expect(() => loadPolicy(policyJson([{ id: "MIT", basis: "blue-oak" }]))).toThrow();
  });

  it("throws for a blue-oak entry rated Lead (AC1)", () => {
    expect(() =>
      loadPolicy(policyJson([{ id: "GPL-3.0-only", basis: "blue-oak", rating: "Lead" }])),
    ).toThrow();
  });

  it("throws for a reason entry with an empty reason (AC1)", () => {
    expect(() =>
      loadPolicy(policyJson([{ id: "CC0-1.0", basis: "reason", reason: "" }])),
    ).toThrow();
  });

  it("throws for duplicate ids (AC1)", () => {
    expect(() =>
      loadPolicy(
        policyJson([
          { id: "MIT", basis: "blue-oak", rating: "Model" },
          { id: "MIT", basis: "blue-oak", rating: "Gold" },
        ]),
      ),
    ).toThrow();
  });
});

describe("findViolations", () => {
  it("passes allowed ids (AC2)", () => {
    expect(findViolations({ MIT: [pkg("a")] }, basicPolicy())).toEqual([]);
  });

  it("reports package, versions and licence for a disallowed id (AC2)", () => {
    const problems = findViolations(
      { "GPL-3.0-only": [pkg("badpkg", ["1.2.3", "2.0.0"])] },
      basicPolicy(),
    );
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("badpkg");
    expect(problems[0]).toContain("1.2.3");
    expect(problems[0]).toContain("2.0.0");
    expect(problems[0]).toContain("GPL-3.0-only");
  });

  it("passes `A OR B` if one side is allowed (AC2)", () => {
    expect(findViolations({ "GPL-3.0-only OR MIT": [pkg("a")] }, basicPolicy())).toEqual([]);
  });

  it("flags `A OR B` if neither side is allowed (AC2)", () => {
    expect(
      findViolations({ "GPL-3.0-only OR AGPL-3.0-only": [pkg("a")] }, basicPolicy()),
    ).toHaveLength(1);
  });

  it("needs both sides of `A AND B` (AC2)", () => {
    const policy = basicPolicy();
    expect(findViolations({ "MIT AND ISC": [pkg("a")] }, policy)).toEqual([]);
    expect(findViolations({ "MIT AND GPL-3.0-only": [pkg("a")] }, policy)).toHaveLength(1);
  });

  it("handles parentheses (AC2)", () => {
    const policy = basicPolicy();
    expect(findViolations({ "(MIT OR GPL-3.0-only) AND ISC": [pkg("a")] }, policy)).toEqual([]);
    expect(
      findViolations({ "(GPL-3.0-only OR AGPL-3.0-only) AND MIT": [pkg("a")] }, policy),
    ).toHaveLength(1);
  });

  it("handles a trailing + (AC2)", () => {
    expect(findViolations({ "Apache-2.0+": [pkg("a")] }, basicPolicy())).toEqual([]);
  });

  it("passes a reviewed package even with a disallowed licence (AC1)", () => {
    const policy = loadPolicy(
      policyJson(
        [{ id: "MIT", basis: "blue-oak", rating: "Model" }],
        [{ package: "special", reason: "Reviewed by hand", date: "2026-01-01" }],
      ),
    );
    const problems = findViolations({ "GPL-3.0-only": [pkg("special"), pkg("other")] }, policy);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("other");
    expect(problems[0]).not.toContain("special");
  });
});

describe("scripts/allowed-licenses.json", () => {
  const read = () =>
    JSON.parse(readFileSync(new URL("./allowed-licenses.json", import.meta.url), "utf8")) as {
      licenses: { basis: string; rating?: string }[];
    };

  it("passes loadPolicy (AC2)", () => {
    expect(() => loadPolicy(read())).not.toThrow();
  });

  it("rates every blue-oak entry Bronze or better (AC2)", () => {
    const ok = ["Model", "Gold", "Silver", "Bronze"];
    for (const entry of read().licenses.filter((l) => l.basis === "blue-oak")) {
      expect(ok).toContain(entry.rating);
    }
  });
});
