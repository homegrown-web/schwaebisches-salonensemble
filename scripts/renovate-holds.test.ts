import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Issue #118: Renovate holds for TypeScript and Node. Reads the config at its
// public seam (the JSON file) and checks what each hold allows, not how the
// range is spelled. How Renovate itself interprets the rules is not covered.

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

// Small evaluator for the range forms Renovate accepts in allowedVersions for
// npm and node: a regex (/.../), or a space-separated set of semver
// comparators, x-ranges (6.0.x, 24) and tilde ranges (~6.0.0). An unknown form
// fails the test instead of passing silently.
function allows(range: string, version: string): boolean {
  const regex = /^\/(.*)\/([a-z]*)$/.exec(range.trim());
  if (regex) return new RegExp(regex[1]!, regex[2]).test(version);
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
            // bare "24" or "6.0" behaves like an x-range
            const given = cmp[2]!.split(".").length;
            return v.slice(0, given).every((n, i) => n === target[i]);
          }
        }
      }
      const xr = /^v?(\d+)(?:\.(\d+|x|\*))?(?:\.(x|\*))?$/.exec(part);
      if (xr) {
        if (v[0] !== Number(xr[1])) return false;
        return xr[2] === undefined || xr[2] === "x" || xr[2] === "*" || v[1] === Number(xr[2]);
      }
      const tilde = /^~v?(\d+)\.(\d+)(?:\.\d+)?$/.exec(part);
      if (tilde) return v[0] === Number(tilde[1]) && v[1] === Number(tilde[2]);
      throw new Error(`Unsupported allowedVersions form in test: ${range}`);
    });
}

function descriptionOf(rule: PackageRule): string {
  return [rule.description ?? []].flat().join(" ").trim();
}

describe("Renovate holds (#118)", () => {
  it("typescript rule allows only versions within 6.0.x (AC1)", () => {
    const range = holdFor("typescript").allowedVersions!;
    expect(allows(range, "6.0.0")).toBe(true);
    expect(allows(range, "6.0.3")).toBe(true);
    expect(allows(range, "6.0.99")).toBe(true);
    expect(allows(range, "6.1.0")).toBe(false);
    expect(allows(range, "7.0.0")).toBe(false);
  });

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
    for (const name of ["typescript", "node", "@types/node"]) {
      expect(descriptionOf(holdFor(name)), name).not.toBe("");
    }
  });

  it("config stays valid JSON with its packageRules (AC4)", () => {
    const config = readConfig();
    expect(Array.isArray(config.packageRules)).toBe(true);
  });
});
