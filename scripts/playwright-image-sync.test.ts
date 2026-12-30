import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, matchesGlob } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Issue #124: the Playwright container image in the workflows must follow the
// @playwright/test version. Reads the workflows, site/package.json and the
// Renovate config at their public seam (the files). AC3 (Docker updates for
// the image are disabled) is deliberately not tested: it would only restate
// the config (#124, as in the #118 dispute).

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const workflowDir = ".github/workflows";
const imagePattern = /mcr\.microsoft\.com\/playwright:v(?<version>[^\s"'@]+?)-noble/g;

interface ImageRef {
  file: string;
  index: number;
  version: string;
}

interface CustomManager {
  customType?: string;
  managerFilePatterns?: string[];
  matchStrings?: string[];
  datasourceTemplate?: string;
  depNameTemplate?: string;
  packageNameTemplate?: string;
  currentValueTemplate?: string;
}

function workflowFiles(): string[] {
  return readdirSync(join(repoRoot, workflowDir))
    .filter((name) => /\.ya?ml$/.test(name))
    .map((name) => `${workflowDir}/${name}`);
}

function read(path: string): string {
  return readFileSync(join(repoRoot, path), "utf8");
}

function imageRefs(): ImageRef[] {
  return workflowFiles().flatMap((file) =>
    [...read(file).matchAll(imagePattern)].map((m) => ({
      file,
      index: m.index,
      version: m.groups!.version!,
    })),
  );
}

function playwrightVersion(): string {
  const pkg = JSON.parse(read("site/package.json")) as {
    devDependencies?: Record<string, string>;
  };
  const version = pkg.devDependencies?.["@playwright/test"];
  if (!version) throw new Error("site/package.json has no devDependency @playwright/test");
  return version;
}

// Renovate's managerFilePatterns: "/…/" is a regex, anything else a glob.
function matchesFilePattern(pattern: string, path: string): boolean {
  const regex = /^\/(.+)\/([a-z]*)$/.exec(pattern);
  if (regex) return new RegExp(regex[1]!, regex[2]).test(path);
  return matchesGlob(path, pattern);
}

// Minimal Handlebars substitution for {{name}} / {{{name}}} in templates.
function applyTemplate(template: string, groups: Record<string, string | undefined>): string {
  return template.replace(/\{\{\{?\s*(\w+)\s*\}?\}\}/g, (_, key: string) => groups[key] ?? "");
}

interface Extracted {
  start: number;
  end: number;
  datasource: string | undefined;
  packageName: string | undefined;
  currentValue: string | undefined;
}

function extract(manager: CustomManager, content: string): Extracted[] {
  return (manager.matchStrings ?? []).flatMap((source) =>
    [...content.matchAll(new RegExp(source, "g"))].map((m) => {
      const groups = { ...m.groups };
      const pick = (template: string | undefined, group: string) =>
        template !== undefined ? applyTemplate(template, groups) : groups[group];
      const depName = pick(manager.depNameTemplate, "depName");
      return {
        start: m.index,
        end: m.index + m[0].length,
        datasource: pick(manager.datasourceTemplate, "datasource"),
        packageName: pick(manager.packageNameTemplate, "packageName") ?? depName,
        currentValue: pick(manager.currentValueTemplate, "currentValue"),
      };
    }),
  );
}

describe("Playwright image follows @playwright/test (#124)", () => {
  it("every workflow's Playwright image tag equals the @playwright/test version (AC1)", () => {
    const expected = playwrightVersion();
    const refs = imageRefs();
    expect(refs.length, "at least one Playwright image reference in workflows").toBeGreaterThan(0);
    for (const ref of refs) {
      expect(ref.version, `${ref.file}: Playwright image tag vs @playwright/test`).toBe(expected);
    }
  });

  it("Renovate customManagers find every Playwright image as npm @playwright/test with the tag's version (AC2)", () => {
    const config = JSON.parse(read(".github/renovate.json")) as {
      customManagers?: CustomManager[];
    };
    const refs = imageRefs();
    expect(refs.length, "at least one Playwright image reference in workflows").toBeGreaterThan(0);

    for (const ref of refs) {
      const managers = (config.customManagers ?? []).filter(
        (manager) =>
          manager.customType === "regex" &&
          (manager.managerFilePatterns ?? []).some((pattern) =>
            matchesFilePattern(pattern, ref.file),
          ),
      );
      const hits = managers
        .flatMap((manager) => extract(manager, read(ref.file)))
        .filter((hit) => hit.start <= ref.index && ref.index < hit.end)
        .filter((hit) => hit.datasource === "npm" && hit.packageName === "@playwright/test");
      expect(
        hits.map((hit) => hit.currentValue),
        `${ref.file}@${ref.index}: image found as npm @playwright/test`,
      ).toContain(ref.version);
    }
  });
});
