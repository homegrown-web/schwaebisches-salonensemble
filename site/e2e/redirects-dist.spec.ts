import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";

const FILE = join(resolve(import.meta.dirname, "../dist"), "_redirects");

interface Rule {
  source: string;
  target: string;
  status: string;
}

function readRules(): Rule[] {
  expect(existsSync(FILE), "dist/_redirects exists").toBe(true);
  return readFileSync(FILE, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== "" && !l.startsWith("#"))
    .map((l) => {
      const [source = "", target = "", status = ""] = l.split(/\s+/);
      return { source, target, status };
    });
}

const EXPECTED: Record<string, string> = {
  "/das-ensemble/": "/#ensemble",
  "/repertoire/": "/#hoeren",
  "/galerie/": "/#referenzen",
  "/kontakt/": "/#anfrage",
  "/impressum/datenschutz/": "/datenschutz/",
};

test.describe("legacy redirects (AC1-AC4)", () => {
  test("AC1: each old path with trailing slash has a 301 rule to its target", () => {
    const rules = readRules();
    for (const [source, target] of Object.entries(EXPECTED)) {
      const rule = rules.find((r) => r.source === source);
      expect(rule, source).toBeDefined();
      expect(rule!.target, source).toBe(target);
      expect(rule!.status, source).toBe("301");
    }
  });

  test("AC2: each old path without trailing slash redirects with 301 to the same target", () => {
    const rules = readRules();
    for (const [source, target] of Object.entries(EXPECTED)) {
      const bare = source.slice(0, -1);
      const rule = rules.find((r) => r.source === bare);
      expect(rule, bare).toBeDefined();
      expect(rule!.target, bare).toBe(target);
      expect(rule!.status, bare).toBe("301");
    }
  });

  test("AC3: no rule matches /impressum/ or any unlisted path", () => {
    const rules = readRules();
    const allowed = new Set(
      Object.keys(EXPECTED).flatMap((s) => [s, s.slice(0, -1)]),
    );
    expect(rules.length).toBe(allowed.size);
    for (const { source } of rules) {
      expect(allowed.has(source), `unexpected source ${source}`).toBe(true);
      expect(source).not.toMatch(/[*:]/);
    }
    const sources = rules.map((r) => r.source);
    expect(sources).not.toContain("/impressum/");
    expect(sources).not.toContain("/impressum");
  });

  test("AC4: every rule is 301, targets start with /, no source twice", () => {
    const rules = readRules();
    expect(rules.length).toBeGreaterThan(0);
    for (const r of rules) {
      expect(r.status, r.source).toBe("301");
      expect(r.target, r.source).toMatch(/^\//);
    }
    const sources = rules.map((r) => r.source);
    expect(new Set(sources).size).toBe(sources.length);
  });
});
