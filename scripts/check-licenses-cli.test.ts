import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findViolations, loadPolicy } from "./check-licenses.mjs";

const pkg = (name: string, versions = ["1.0.0"]) => ({ name, versions });

const mitIsc = () =>
  loadPolicy({
    blueOakListVersion: "1.0.0",
    adr: "0000",
    licenses: [
      { id: "MIT", basis: "blue-oak", rating: "Model" },
      { id: "ISC", basis: "blue-oak", rating: "Bronze" },
    ],
    reviewed: [],
  });

const violates = (expression: string) =>
  findViolations({ [expression]: [pkg("a")] }, mitIsc()).length === 1;

describe("findViolations keeps SPDX grouping and precedence (AC2)", () => {
  it("flags a disallowed AND-operand next to a parenthesised OR (AC2)", () => {
    expect(violates("GPL-3.0-only AND (MIT OR ISC)")).toBe(true);
    expect(violates("AGPL-3.0-only AND (GPL-3.0-only OR MIT)")).toBe(true);
  });

  it("passes when a parenthesised OR is satisfied and the rest is allowed (AC2)", () => {
    expect(violates("(GPL-3.0-only OR MIT) AND ISC")).toBe(false);
  });

  it("binds AND tighter than OR (AC2)", () => {
    expect(violates("GPL-3.0-only OR MIT AND ISC")).toBe(false);
    expect(violates("GPL-3.0-only AND MIT OR GPL-2.0-only")).toBe(true);
  });

  it("flags a satisfied OR group ANDed with a disallowed licence (AC2)", () => {
    expect(violates("(GPL-3.0-only OR MIT) AND GPL-2.0-only")).toBe(true);
  });

  it("handles nested parentheses (AC2)", () => {
    expect(violates("MIT AND (GPL-3.0-only OR (ISC AND MIT))")).toBe(false);
    expect(violates("MIT AND (GPL-3.0-only OR (ISC AND GPL-2.0-only))")).toBe(true);
  });

  it("treats unbalanced parentheses as a violation (AC2)", () => {
    expect(violates("(MIT OR ISC")).toBe(true);
    expect(violates("MIT OR ISC)")).toBe(true);
    expect(violates("((MIT)")).toBe(true);
  });
});

describe("node scripts/check-licenses.mjs (AC2)", () => {
  const allowed = () => {
    const json = JSON.parse(
      readFileSync(new URL("./allowed-licenses.json", import.meta.url), "utf8"),
    ) as { licenses: { id: string }[] };
    const ids = json.licenses.map((l) => l.id);
    const outside = ["GPL-3.0-only", "AGPL-3.0-only", "SSPL-1.0"].find((id) => !ids.includes(id));
    if (!ids[0] || !outside) throw new Error("cannot pick licences for the CLI test");
    return { allowedId: ids[0], outsideId: outside };
  };

  const run = (input: unknown) =>
    spawnSync("node", ["scripts/check-licenses.mjs"], {
      cwd: new URL("..", import.meta.url),
      input: JSON.stringify(input),
      encoding: "utf8",
    });

  it("exits 1 and names the package for a licence outside the allow-list (AC2)", () => {
    const { outsideId } = allowed();
    const result = run({ [outsideId]: [pkg("badpkg-cli", ["9.9.9"])] });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("badpkg-cli");
  });

  it("exits 1 for an AND group hiding a disallowed licence (AC2)", () => {
    const { allowedId, outsideId } = allowed();
    const result = run({
      [`${outsideId} AND (${allowedId} OR ${allowedId})`]: [pkg("grouped-cli")],
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("grouped-cli");
  });

  it("exits 0 for an allowed licence (AC2)", () => {
    const { allowedId } = allowed();
    const result = run({ [allowedId]: [pkg("goodpkg-cli")] });
    expect(result.status).toBe(0);
  });
});
