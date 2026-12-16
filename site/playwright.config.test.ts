import { readdirSync } from "node:fs";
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

// The project setup of ADR 0009: engine-only projects (issue #97). Issue #101
// (AC8) removed today's four width projects and the list of moved specs:
// every local spec runs in the engine projects.

const siteDir = fileURLToPath(new URL(".", import.meta.url));

type Config = PlaywrightTestConfig & { projects: Project[] };
type ConfigModule = { default: Config };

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
const remoteSpecs = ["deployed/x.spec.ts", "smoke/x.spec.ts"];

/** Every spec in site/e2e outside deployed/ and smoke/, relative to e2e/. */
function localSpecs(dir = resolve(siteDir, "e2e"), prefix = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const rel = prefix + entry.name;
    if (entry.isDirectory()) {
      return ["deployed", "smoke"].includes(rel)
        ? []
        : localSpecs(resolve(dir, entry.name), `${rel}/`);
    }
    return entry.name.endsWith(".spec.ts") ? [rel] : [];
  });
}

const isFilesSpec = (spec: string) =>
  /(-dist|-source)\.spec\.ts$|(^|\/)axe-source\.spec\.ts$/.test(spec);

/** Today's browser specs plus one a later feature might add. */
function browserSpecs(): string[] {
  const specs = localSpecs().filter((spec) => !isFilesSpec(spec));
  expect(specs.length, "browser specs in site/e2e").toBeGreaterThan(0);
  return [...specs, "a-new-section.spec.ts"];
}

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

// Test-Change-Approved for #101: AC8 removes the width projects and the
// list of moved specs, so the transition checks of #97 (AC4) are replaced.
describe("engine projects only (#101 AC8)", () => {
  it("only the engine projects exist locally: chromium, and webkit with CI or PW_WEBKIT=1 (#101 AC8)", async () => {
    const names = (c: Config) => c.projects.map((p) => p.name).sort();
    expect(names((await loadConfig({})).default)).toEqual(["chromium"]);
    expect(names((await loadConfig({ PW_WEBKIT: "1" })).default)).toEqual(["chromium", "webkit"]);
    expect(names((await loadConfig({ CI: "1" })).default)).toEqual(["chromium", "webkit"]);
  });

  it("chromium runs every local browser spec, including one added later (#101 AC8)", async () => {
    const { default: config } = await loadConfig({ CI: "1" });
    const chromium = project(config, "chromium");
    for (const spec of browserSpecs()) {
      expect(runsFile(config, chromium, spec), spec).toBe(true);
    }
  });

  it("webkit runs every local browser spec, including one added later (#101 AC8)", async () => {
    const { default: config } = await loadConfig({ PW_WEBKIT: "1" });
    const webkit = project(config, "webkit");
    for (const spec of browserSpecs()) {
      expect(runsFile(config, webkit, spec), spec).toBe(true);
    }
  });

  it("the Files specs run in chromium only (#101 AC8)", async () => {
    const { default: config } = await loadConfig({ CI: "1" });
    const chromium = project(config, "chromium");
    const webkit = project(config, "webkit");
    for (const spec of [...filesSpecs, ...localSpecs().filter(isFilesSpec)]) {
      expect(runsFile(config, chromium, spec), `chromium: ${spec}`).toBe(true);
      expect(runsFile(config, webkit, spec), `webkit: ${spec}`).toBe(false);
    }
  });

  it("the specs against a deployed site run in neither engine project (#101 AC8)", async () => {
    const { default: config } = await loadConfig({ CI: "1" });
    for (const name of ["chromium", "webkit"]) {
      for (const spec of remoteSpecs) {
        expect(runsFile(config, project(config, name), spec), `${name}: ${spec}`).toBe(false);
      }
    }
  });
});
