import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const hook = join(repoRoot, ".claude/hooks/tests-lock.sh");
const ISSUE = "https://github.com/homegrown-web/schwaebisches-salonensemble/issues/35";
const TEST_FILE = "site/e2e/header.spec.ts";
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** Runs the hook on an edit of `rel` in a locked project with an optional approval token. */
function runHook(rel: string, token?: string) {
  const dir = mkdtempSync(join(tmpdir(), "tests-lock-"));
  dirs.push(dir);
  mkdirSync(join(dir, ".claude/state"), { recursive: true });
  writeFileSync(join(dir, ".claude/state/tests-locked"), "");
  if (token !== undefined) writeFileSync(join(dir, ".claude/state/test-change-approved"), token);
  return spawnSync("bash", [hook], {
    encoding: "utf8",
    input: JSON.stringify({ tool_name: "Edit", tool_input: { file_path: join(dir, rel) } }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir },
  }).status;
}

describe("tests-lock hook with an approval token (#35 AC6)", () => {
  it("blocks a test edit while locked without a token (#35 AC6)", () => {
    expect(runHook(TEST_FILE)).toBe(2);
  });

  it.each([`${ISSUE}\n`, `${ISSUE}#issuecomment-123456789\n`])(
    "allows a test edit while locked when %j of this repo is approved (#35 AC6)",
    (token) => expect(runHook(TEST_FILE, token)).toBe(0),
  );

  it.each([
    "",
    "https://github.com/homegrown-web/core/issues/35\n",
    `${ISSUE.replace("issues", "pull")}\n`,
  ])("blocks a test edit while locked when the token is %j (#35 AC6)", (token) =>
    expect(runHook(TEST_FILE, token)).toBe(2),
  );

  it("allows non-test files while locked (#35 AC6)", () => {
    expect(runHook("site/src/components/SiteHeader.astro")).toBe(0);
  });
});
