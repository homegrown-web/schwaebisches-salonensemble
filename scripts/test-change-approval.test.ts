import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { approve, release } from "./test-change-approval.mjs";

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const cli = join(repoRoot, "scripts/test-change-approval.mjs");
const hook = join(repoRoot, ".claude/hooks/tests-lock.sh");
const ISSUE = "https://github.com/homegrown-web/schwaebisches-salonensemble/issues/35";
const COMMENT = `${ISSUE}#issuecomment-987654321`;
const INVALID = [
  "",
  "approved",
  "https://github.com/homegrown-web/core/issues/35",
  "https://github.com/homegrown-web/schwaebisches-salonensemble/pull/35",
  `${ISSUE}/edit`,
  "https://example.org/homegrown-web/schwaebisches-salonensemble/issues/35",
];

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
function root() {
  const dir = mkdtempSync(join(tmpdir(), "approval-"));
  dirs.push(dir);
  return dir;
}
const token = (dir: string) => join(dir, ".claude/state/test-change-approved");
const firstLine = (dir: string) => readFileSync(token(dir), "utf8").split("\n")[0];

describe("approve / release (#35 AC6)", () => {
  it("approve writes an issue URL as the token's first line, creating the state dir (#35 AC6)", () => {
    const dir = root();
    approve(ISSUE, dir);
    expect(firstLine(dir)).toBe(ISSUE);
  });

  it("approve accepts an issue-comment URL (#35 AC6)", () => {
    const dir = root();
    approve(COMMENT, dir);
    expect(firstLine(dir)).toBe(COMMENT);
  });

  for (const url of INVALID) {
    it(`approve throws and writes nothing for ${JSON.stringify(url)} (#35 AC6)`, () => {
      const dir = root();
      expect(() => approve(url, dir)).toThrow();
      expect(existsSync(token(dir))).toBe(false);
    });
  }

  it("release removes the token (#35 AC6)", () => {
    const dir = root();
    approve(ISSUE, dir);
    release(dir);
    expect(existsSync(token(dir))).toBe(false);
  });

  it("release does not fail when there is no token (#35 AC6)", () => {
    const dir = root();
    expect(() => release(dir)).not.toThrow();
    mkdirSync(join(dir, ".claude/state"), { recursive: true });
    expect(() => release(dir)).not.toThrow();
  });
});

describe("test-change-approval CLI (#35 AC6)", () => {
  const run = (dir: string, ...args: string[]) =>
    spawnSync(process.execPath, [cli, ...args], { cwd: dir, encoding: "utf8" });

  it("approve <url> writes the token under the current directory (#35 AC6)", () => {
    const dir = root();
    const r = run(dir, "approve", ISSUE);
    expect(r.status).toBe(0);
    expect(firstLine(dir)).toBe(ISSUE);
  });

  it("approve with an invalid URL exits 1 with a message and writes nothing (#35 AC6)", () => {
    const dir = root();
    const r = run(dir, "approve", "https://github.com/homegrown-web/core/issues/35");
    expect(r.status).toBe(1);
    expect(r.stderr.trim()).not.toBe("");
    expect(existsSync(token(dir))).toBe(false);
  });

  it("release removes the token (#35 AC6)", () => {
    const dir = root();
    expect(run(dir, "approve", ISSUE).status).toBe(0);
    const r = run(dir, "release");
    expect(r.status).toBe(0);
    expect(existsSync(token(dir))).toBe(false);
  });
});

describe("one approved change through the lock (#35 AC6)", () => {
  it("the hook lets a test edit through after approve and blocks it again after release (#35 AC6)", () => {
    const dir = root();
    mkdirSync(join(dir, ".claude/state"), { recursive: true });
    writeFileSync(join(dir, ".claude/state/tests-locked"), "");
    const edit = () =>
      spawnSync("bash", [hook], {
        encoding: "utf8",
        input: JSON.stringify({
          tool_name: "Edit",
          tool_input: { file_path: join(dir, "site/e2e/header.spec.ts") },
        }),
        env: { ...process.env, CLAUDE_PROJECT_DIR: dir },
      }).status;
    expect(edit()).toBe(2);
    approve(ISSUE, dir);
    expect(edit()).toBe(0);
    release(dir);
    expect(edit()).toBe(2);
  });
});
