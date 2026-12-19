import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The project setup of ADR 0009: engine-only projects (issues #97, #101).
// Asks Playwright itself which tests each project runs (`--list`), so the
// test does not re-implement Playwright's file matching (ADR 0010).

const siteDir = fileURLToPath(new URL(".", import.meta.url));
const e2eDir = resolve(siteDir, "e2e");

interface ListedSpec {
  file: string;
  tags: string[];
  tests: { projectName: string }[];
}
interface ListedSuite {
  specs?: ListedSpec[];
  suites?: ListedSuite[];
}

type Listing = Map<string, { files: Set<string>; tags: Set<string> }>;

/** Project name → spec files (relative to e2e/) and tags of the tests it runs. */
function list(env: Record<string, string>): Listing {
  const out = execFileSync(
    resolve(siteDir, "node_modules/.bin/playwright"),
    ["test", "--list", "--reporter=json"],
    {
      cwd: siteDir,
      encoding: "utf8",
      env: { PATH: process.env["PATH"] ?? "", HOME: process.env["HOME"] ?? "", ...env },
    },
  );
  const listing: Listing = new Map();
  const walk = (suite: ListedSuite) => {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests) {
        const entry = listing.get(test.projectName) ?? { files: new Set(), tags: new Set() };
        entry.files.add(spec.file);
        for (const tag of spec.tags) entry.tags.add(tag);
        listing.set(test.projectName, entry);
      }
    }
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const suite of (JSON.parse(out) as { suites: ListedSuite[] }).suites) walk(suite);
  return listing;
}

function project(listing: Listing, name: string) {
  const found = listing.get(name);
  expect(found, `project "${name}"`).toBeDefined();
  return found!;
}

/** Every spec in site/e2e outside deployed/, smoke/ and fixtures/. */
function localSpecs(dir = e2eDir, prefix = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const rel = prefix + entry.name;
    if (entry.isDirectory()) {
      return ["deployed", "smoke", "fixtures"].includes(rel)
        ? []
        : localSpecs(resolve(dir, entry.name), `${rel}/`);
    }
    return entry.name.endsWith(".spec.ts") ? [rel] : [];
  });
}

// a11y.spec.ts makes one test per built page, so without a build (the unit
// job) it lists none; a11y-dist.spec.ts guards that case.
const needsBuild = (spec: string) => spec === "a11y.spec.ts";

const isFilesSpec = (spec: string) =>
  /(-dist|-source)\.spec\.ts$|(^|\/)axe-source\.spec\.ts$/.test(spec);

const ci = list({ CI: "1" });

describe("engine projects (#97 AC3, #101 AC8)", () => {
  it("only chromium runs locally; webkit joins with CI or PW_WEBKIT=1", () => {
    expect([...list({}).keys()].sort()).toEqual(["chromium"]);
    expect([...list({ PW_WEBKIT: "1" }).keys()].sort()).toEqual(["chromium", "webkit"]);
    expect([...ci.keys()].sort()).toEqual(["chromium", "webkit"]);
  });

  it("chromium runs every local spec", () => {
    const files = project(ci, "chromium").files;
    const specs = localSpecs().filter((spec) => !needsBuild(spec));
    expect(specs.length).toBeGreaterThan(0);
    for (const spec of specs) expect(files.has(spec), spec).toBe(true);
  });

  it("webkit runs every local browser spec, but no Files spec", () => {
    const files = project(ci, "webkit").files;
    for (const spec of localSpecs().filter((spec) => !needsBuild(spec))) {
      expect(files.has(spec), spec).toBe(!isFilesSpec(spec));
    }
  });

  it("webkit skips tests tagged @structure, chromium runs them", () => {
    expect(project(ci, "chromium").tags.has("structure")).toBe(true);
    expect(project(ci, "webkit").tags.has("structure")).toBe(false);
  });

  it("specs against a deployed site run in neither engine project", () => {
    for (const name of ["chromium", "webkit"]) {
      for (const file of project(ci, name).files) {
        expect(file, `${name}: ${file}`).not.toMatch(/^(deployed|smoke|fixtures)\//);
      }
    }
  });
});
