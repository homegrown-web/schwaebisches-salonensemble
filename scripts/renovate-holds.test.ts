import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Issue #118: Renovate holds for Node. Reads the config at its public seam (the
// JSON file) and checks what each hold allows against .nvmrc, not how the range
// is spelled. How Renovate itself interprets the rules is not covered. The
// TypeScript hold (AC1) is not tested: it would only restate the config
// (test dispute, #118 comment 7858824408).

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));

interface PackageRule {
  description?: string | string[];
  matchPackageNames?: string[];
  allowedVersions?: string;
  [key: string]: unknown;
}

function readConfig(): { packageRules?: PackageRule[] } {
  return JSON.parse(readFileSync(join(repoRoot, ".github/renovate.json"), "utf8")) as {
    packageRules?: PackageRule[];
  };
}

function nvmrcMajor(): number {
  const raw = readFileSync(join(repoRoot, ".nvmrc"), "utf8").trim();
  const match = /^v?(\d+)/.exec(raw);
  if (!match) throw new Error(`.nvmrc has no major version: ${raw}`);
  return Number(match[1]);
}

function holdFor(name: string): PackageRule {
  const rules = (readConfig().packageRules ?? []).filter(
    (rule) => rule.matchPackageNames?.includes(name) && rule.allowedVersions !== undefined,
  );
  expect(rules, `exactly one packageRule with allowedVersions for ${name}`).toHaveLength(1);
  return rules[0]!;
}

type Version = [number, number, number];

function parse(version: string): Version {
  const parts = version.replace(/^v/, "").split(".").map(Number);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

function compare(a: Version, b: Version): number {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i]! - b[i]!;
  return 0;
}

// Small evaluator for the range forms a major hold is written in for npm and
// node: a space-separated set of semver comparators (<25.0.0, >=24) and
// x-ranges (24, 24.x). An unknown form fails the test instead of passing
// silently.
function allows(range: string, version: string): boolean {
  const v = parse(version);
  return range
    .trim()
    .split(/\s+/)
    .every((part) => {
      const cmp = /^(<=|>=|<|>|=)?v?(\d+(?:\.\d+){0,2})$/.exec(part);
      if (cmp) {
        const target = parse(cmp[2]!);
        const c = compare(v, target);
        switch (cmp[1]) {
          case "<":
            return c < 0;
          case "<=":
            return c <= 0;
          case ">":
            return c > 0;
          case ">=":
            return c >= 0;
          default: {
            // bare "24" or "24.1" behaves like an x-range
            const given = cmp[2]!.split(".").length;
            return v.slice(0, given).every((n, i) => n === target[i]);
          }
        }
      }
      const xr = /^v?(\d+)\.(x|\*)(?:\.(x|\*))?$/.exec(part);
      if (xr) return v[0] === Number(xr[1]);
      throw new Error(`Unsupported allowedVersions form in test: ${range}`);
    });
}

function descriptionOf(rule: PackageRule): string {
  return [rule.description ?? []].flat().join(" ").trim();
}

describe("Renovate holds (#118)", () => {
  it.each(["node", "@types/node"])(
    "%s rule allows only versions below the next major after .nvmrc (AC2)",
    (name) => {
      const major = nvmrcMajor();
      const range = holdFor(name).allowedVersions!;
      expect(allows(range, `${major}.0.0`)).toBe(true);
      expect(allows(range, `${major}.99.99`)).toBe(true);
      expect(allows(range, `${major + 1}.0.0`)).toBe(false);
      expect(allows(range, `${major + 2}.0.0`)).toBe(false);
    },
  );

  it("each hold carries a description of why and when to lift it (AC3)", () => {
    // Wording is checked in review; the test proves a description exists.
    for (const name of ["node", "@types/node"]) {
      expect(descriptionOf(holdFor(name)), name).not.toBe("");
    }
  });

  it("config stays valid JSON with its packageRules (AC4)", () => {
    const config = readConfig();
    expect(Array.isArray(config.packageRules)).toBe(true);
  });
});
