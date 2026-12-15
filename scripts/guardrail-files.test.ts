import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs module without types
import { checkCommits, guardrailFiles } from "./check-test-lock.mjs";

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fixture(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "guardrails-"));
  dirs.push(root);
  mkdirSync(join(root, "scripts"));
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(root, "scripts", name), content);
  }
  return root;
}

const commit = (path: string) => ({
  sha: "a",
  subject: "feat: x",
  body: "",
  files: [{ status: "M" as const, path }],
});

describe("changed helper counts as guardrail (AC1)", () => {
  it("reports scripts/is-main.mjs like scripts/guard-command.mjs (AC1)", () => {
    const result = checkCommits([
      commit("scripts/is-main.mjs"),
      commit("scripts/guard-command.mjs"),
    ]);
    expect(result.guardrails).toContain("scripts/is-main.mjs");
    expect(result.guardrails).toContain("scripts/guard-command.mjs");
  });

  it("counts every path in the given guardrail list (AC1)", () => {
    const result = checkCommits(
      [commit("scripts/shared.mjs"), commit("scripts/other.mjs")],
      ["scripts/shared.mjs"],
    );
    expect(result.guardrails).toEqual(["scripts/shared.mjs"]);
  });
});

describe("guardrailFiles follows imports (AC2)", () => {
  it("returns both guards and their transitive local imports, sorted (AC2)", () => {
    const root = fixture({
      "guard-command.mjs": 'import { a } from "./helper.mjs";\nimport fs from "node:fs";\n',
      "check-test-lock.mjs": 'import { b } from "./other.mjs";\n',
      "helper.mjs": 'import { c } from "./deep.mjs";\nexport const a = 1;\n',
      "deep.mjs": "export const c = 1;\n",
      "other.mjs": "export const b = 1;\n",
      "unrelated.mjs": "export const u = 1;\n",
    });
    expect(guardrailFiles(root)).toEqual([
      "scripts/check-test-lock.mjs",
      "scripts/deep.mjs",
      "scripts/guard-command.mjs",
      "scripts/helper.mjs",
      "scripts/other.mjs",
    ]);
  });

  it("includes scripts/is-main.mjs for the real repository (AC2)", () => {
    const files: string[] = guardrailFiles();
    expect(files).toEqual(
      expect.arrayContaining([
        "scripts/guard-command.mjs",
        "scripts/check-test-lock.mjs",
        "scripts/is-main.mjs",
      ]),
    );
    expect(files).toEqual([...files].sort());
  });
});

describe("reviewer guardrail list (AC3)", () => {
  it("names every file check-test-lock treats as a guardrail (AC3)", () => {
    const reviewer = readFileSync(join(repoRoot, ".claude/agents/reviewer.md"), "utf8");
    const files: string[] = guardrailFiles();
    for (const file of files) expect(reviewer).toContain(file);
  });
});
