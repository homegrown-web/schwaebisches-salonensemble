import { existsSync } from "node:fs";
import { matchesGlob, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  PlaywrightTestConfig,
  PlaywrightTestOptions,
  PlaywrightWorkerOptions,
  Project as BaseProject,
} from "@playwright/test";
import { afterEach, describe, expect, it, vi } from "vitest";

type Project = BaseProject<PlaywrightTestOptions, PlaywrightWorkerOptions>;

// The transitional project setup of issue #97 (ADR 0009): engine-only
// projects next to today's four width projects, with one list of moved specs.

const siteDir = fileURLToPath(new URL(".", import.meta.url));

type Config = PlaywrightTestConfig & { projects: Project[] };
type ConfigModule = { default: Config; movedSpecs: readonly string[] };

async function loadConfig(env: Record<string, string | undefined>): Promise<ConfigModule> {
  vi.resetModules();
  vi.stubEnv("BASE_URL", undefined);
  vi.stubEnv("CI", undefined);
  vi.stubEnv("PW_WEBKIT", undefined);
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  return (await import("./playwright.config")) as unknown as ConfigModule;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

type Pattern = string | RegExp | readonly (string | RegExp)[] | undefined;

// Playwright's file matching: a RegExp is tested against the absolute path,
// a glob is matched as "**/<glob>".
function matches(pattern: Pattern, file: string): boolean {
  if (pattern === undefined) return false;
  const patterns = Array.isArray(pattern) ? pattern : [pattern];
  return patterns.some((p: string | RegExp) => {
    if (p instanceof RegExp) {
      p.lastIndex = 0;
      return p.test(file);
    }
    return matchesGlob(file, p.startsWith("**/") ? p : `**/${p}`);
  });
}

const defaultTestMatch = /\.(spec|test)\.[cm]?[jt]sx?$/;

function runsFile(config: Config, project: Project, spec: string): boolean {
  const testDir = resolve(siteDir, project.testDir ?? config.testDir ?? ".");
  const file = resolve(testDir, spec);
  const testMatch = project.testMatch ?? config.testMatch;
  const included = testMatch === undefined ? defaultTestMatch.test(file) : matches(testMatch, file);
  return included && !matches(project.testIgnore ?? config.testIgnore, file);
}

function project(config: Config, name: string): Project {
  const found = config.projects.find((p) => p.name === name);
  expect(found, `project "${name}"`).toBeDefined();
  return found as Project;
}

function grepMatches(pattern: RegExp | RegExp[] | undefined, title: string): boolean {
  if (pattern === undefined) return false;
  return (Array.isArray(pattern) ? pattern : [pattern]).some((re) => {
    re.lastIndex = 0;
    return re.test(title);
  });
}

const filesSpecs = ["x-dist.spec.ts", "x-source.spec.ts", "axe-source.spec.ts"];
const widthProjects = ["mobile", "desktop", "mobile-webkit", "desktop-webkit"];

describe("engine projects (AC3)", () => {
  it("the chromium and webkit projects exist and set no viewport (AC3)", async () => {
    const { default: config } = await loadConfig({ CI: "1" });
    for (const name of ["chromium", "webkit"]) {
      expect(project(config, name).use?.viewport, name).toBeUndefined();
    }
  });

  it("webkit runs locally only with PW_WEBKIT=1, and always in CI (AC3)", async () => {
    const names = (c: Config) => c.projects.map((p) => p.name);
    expect(names((await loadConfig({})).default)).not.toContain("webkit");
    expect(names((await loadConfig({ PW_WEBKIT: "1" })).default)).toContain("webkit");
    expect(names((await loadConfig({ CI: "1" })).default)).toContain("webkit");
  });

  it("chromium runs the Files specs and every moved spec (AC3)", async () => {
    const { default: config, movedSpecs } = await loadConfig({ CI: "1" });
    const chromium = project(config, "chromium");
    for (const spec of [...filesSpecs, ...movedSpecs]) {
      expect(runsFile(config, chromium, spec), spec).toBe(true);
    }
  });

  it("webkit runs the moved specs and ignores the Files specs (AC3)", async () => {
    const { default: config, movedSpecs } = await loadConfig({ PW_WEBKIT: "1" });
    const webkit = project(config, "webkit");
    for (const spec of movedSpecs) {
      expect(runsFile(config, webkit, spec), spec).toBe(true);
    }
    for (const spec of filesSpecs) {
      expect(runsFile(config, webkit, spec), spec).toBe(false);
    }
  });

  it("webkit skips tests tagged @structure and chromium runs them (AC3)", async () => {
    const { default: config } = await loadConfig({ CI: "1" });
    const title = "lists the links in order @structure";
    const webkit = project(config, "webkit");
    const chromium = project(config, "chromium");
    expect(grepMatches(webkit.grepInvert ?? config.grepInvert ?? undefined, title)).toBe(true);
    expect(
      grepMatches(webkit.grepInvert ?? config.grepInvert ?? undefined, "lays out the hero"),
    ).toBe(false);
    expect(grepMatches(chromium.grepInvert ?? config.grepInvert ?? undefined, title)).toBe(false);
  });
});

describe("transition from the width projects (AC4)", () => {
  it("the moved specs are one exported list of existing spec files, including viewport-guard (AC4)", async () => {
    const { movedSpecs } = await loadConfig({ CI: "1" });
    expect(Array.isArray(movedSpecs)).toBe(true);
    expect(movedSpecs).toContain("viewport-guard.spec.ts");
    for (const spec of movedSpecs) {
      expect(existsSync(resolve(siteDir, "e2e", spec)), spec).toBe(true);
    }
  });

  it("today's four width projects still exist (AC4)", async () => {
    const { default: config } = await loadConfig({ CI: "1" });
    for (const name of widthProjects) project(config, name);
  });

  it("the width projects ignore the Files specs and the moved specs (AC4)", async () => {
    const { default: config, movedSpecs } = await loadConfig({ CI: "1" });
    for (const name of widthProjects) {
      const p = project(config, name);
      for (const spec of [...filesSpecs, ...movedSpecs]) {
        expect(runsFile(config, p, spec), `${name}: ${spec}`).toBe(false);
      }
    }
  });

  it("the width projects still run a spec not yet moved (AC4)", async () => {
    const { default: config, movedSpecs } = await loadConfig({ CI: "1" });
    expect(movedSpecs).not.toContain("enquiry-form.spec.ts");
    for (const name of widthProjects) {
      expect(runsFile(config, project(config, name), "enquiry-form.spec.ts"), name).toBe(true);
    }
  });
});
