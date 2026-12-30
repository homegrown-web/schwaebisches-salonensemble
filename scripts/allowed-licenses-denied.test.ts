import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findViolations, loadPolicy } from "./check-licenses.mjs";

const policy = () =>
  loadPolicy(JSON.parse(readFileSync(new URL("./allowed-licenses.json", import.meta.url), "utf8")));

const pkg = { name: "some-package", versions: ["1.0.0"] };

describe("allow-list denies Unlicense (AC8)", () => {
  it("reports a package licensed Unlicense (AC8)", () => {
    const problems = findViolations({ Unlicense: [pkg] }, policy());
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("some-package");
  });

  it("reports Unlicense OR another disallowed licence (AC8)", () => {
    expect(findViolations({ "Unlicense OR GPL-3.0-only": [pkg] }, policy())).toHaveLength(1);
  });

  it("does not let Unlicense AND an allowed licence pass (AC8)", () => {
    expect(findViolations({ "Unlicense AND MIT": [pkg] }, policy())).toHaveLength(1);
    expect(findViolations({ "MIT AND Unlicense": [pkg] }, policy())).toHaveLength(1);
  });
});
