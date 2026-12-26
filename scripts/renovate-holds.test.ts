import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Issue #118: Renovate holds for Node. Reads the config at its public seam (the
// JSON file) and checks that each hold agrees with .nvmrc. It does not evaluate
// semver ranges itself (ADR 0010): the hold is written in one agreed form,
// "<N.0.0", and anything else fails here. The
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

function descriptionOf(rule: PackageRule): string {
  return [rule.description ?? []].flat().join(" ").trim();
}

describe("Renovate holds (#118)", () => {
  it.each(["node", "@types/node"])(
    "%s rule allows only versions below the next major after .nvmrc (AC2)",
    (name) => {
      expect(holdFor(name).allowedVersions).toBe(`<${nvmrcMajor() + 1}.0.0`);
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
