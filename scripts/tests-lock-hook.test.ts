import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const hook = join(repoRoot, ".claude/hooks/tests-lock.sh");
const REPO_ISSUES = "https://github.com/homegrown-web/schwaebisches-salonensemble/issues";
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** A project dir with an optional lock and an optional approval token (raw file content). */
function project({ locked, token }: { locked: boolean; token?: string }) {
  const dir = mkdtempSync(join(tmpdir(), "tests-lock-"));
  dirs.push(dir);
  mkdirSync(join(dir, ".claude/state"), { recursive: true });
  if (locked) writeFileSync(join(dir, ".claude/state/tests-locked"), "");
  if (token !== undefined) writeFileSync(join(dir, ".claude/state/test-change-approved"), token);
  return dir;
}

function runHook(dir: string, rel: string) {
  return spawnSync("bash", [hook], {
    encoding: "utf8",
    input: JSON.stringify({ tool_name: "Edit", tool_input: { file_path: join(dir, rel) } }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir },
  }).status;
}

const testFiles = ["site/e2e/header.spec.ts", "scripts/x.test.ts", "site/e2e/fixtures/a.json"];

describe("tests-lock hook with an approval token (#35 AC6)", () => {
  for (const rel of testFiles) {
    it(`allows editing ${rel} while locked when an issue URL of this repo is approved (#35 AC6)`, () => {
      const dir = project({ locked: true, token: `${REPO_ISSUES}/35\n` });
      expect(runHook(dir, rel)).toBe(0);
    });
  }

  it("allows the edit when the token is an issue-comment URL of this repo (#35 AC6)", () => {
    const dir = project({ locked: true, token: `${REPO_ISSUES}/35#issuecomment-123456789\n` });
    expect(runHook(dir, "site/e2e/header.spec.ts")).toBe(0);
  });

  it("reads only the token's first line (#35 AC6)", () => {
    const dir = project({ locked: true, token: `${REPO_ISSUES}/35\nnote from the session\n` });
    expect(runHook(dir, "site/e2e/header.spec.ts")).toBe(0);
  });

  it("blocks test edits while locked without a token (#35 AC6)", () => {
    const dir = project({ locked: true });
    expect(runHook(dir, "site/e2e/header.spec.ts")).toBe(2);
  });

  const invalid: Record<string, string> = {
    empty: "",
    "blank line": "\n",
    "plain text": "approved\n",
    "another repo": "https://github.com/homegrown-web/core/issues/35\n",
    "a pull request": "https://github.com/homegrown-web/schwaebisches-salonensemble/pull/35\n",
    "an issue URL with extra path": `${REPO_ISSUES}/35/edit\n`,
    "an issue URL without number": `${REPO_ISSUES}/\n`,
    "a URL on its second line only": `approved\n${REPO_ISSUES}/35\n`,
    "a non-GitHub host":
      "https://example.org/homegrown-web/schwaebisches-salonensemble/issues/35\n",
  };
  for (const [name, token] of Object.entries(invalid)) {
    it(`blocks test edits while locked when the token is ${name} (#35 AC6)`, () => {
      const dir = project({ locked: true, token });
      expect(runHook(dir, "site/e2e/header.spec.ts")).toBe(2);
    });
  }

  it("allows non-test files while locked, with or without a token (#35 AC6)", () => {
    expect(runHook(project({ locked: true }), "site/src/components/SiteHeader.astro")).toBe(0);
    expect(
      runHook(project({ locked: true, token: "x\n" }), "site/src/components/SiteHeader.astro"),
    ).toBe(0);
  });

  it("allows test edits without a lock, with or without a token (#35 AC6)", () => {
    expect(runHook(project({ locked: false }), "site/e2e/header.spec.ts")).toBe(0);
    expect(runHook(project({ locked: false, token: "x\n" }), "site/e2e/header.spec.ts")).toBe(0);
  });
});
