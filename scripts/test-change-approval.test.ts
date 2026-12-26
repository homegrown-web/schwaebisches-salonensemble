import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { approve, release } from "./test-change-approval.mjs";

const cli = join(dirname(fileURLToPath(import.meta.url)), "test-change-approval.mjs");
const ISSUE = "https://github.com/homegrown-web/schwaebisches-salonensemble/issues/35";
const DISPUTE = `${ISSUE}#issuecomment-1`;
const OTHER_REPO = "https://github.com/homegrown-web/core/issues/35";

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
  it("approve writes the URL as the token's first line, creating the state dir (#35 AC6)", () => {
    const dir = root();
    approve(DISPUTE, dir);
    expect(firstLine(dir)).toBe(DISPUTE);
  });

  it("approve throws for an invalid URL and writes nothing (#35 AC6)", () => {
    const dir = root();
    expect(() => approve(OTHER_REPO, dir)).toThrow();
    expect(existsSync(token(dir))).toBe(false);
  });

  it("release removes the token and tolerates a missing one (#35 AC6)", () => {
    const dir = root();
    approve(DISPUTE, dir);
    release(dir);
    expect(existsSync(token(dir))).toBe(false);
    expect(() => release(dir)).not.toThrow();
  });

  it("the CLI approves, rejects an invalid URL with exit 1 and releases (#35 AC6)", () => {
    const dir = root();
    const run = (...args: string[]) =>
      spawnSync(process.execPath, [cli, ...args], { cwd: dir, encoding: "utf8" });
    const rejected = run("approve", OTHER_REPO);
    expect(rejected.status).toBe(1);
    expect(rejected.stderr.trim()).not.toBe("");
    expect(existsSync(token(dir))).toBe(false);
    expect(run("approve", DISPUTE).status).toBe(0);
    expect(firstLine(dir)).toBe(DISPUTE);
    expect(run("release").status).toBe(0);
    expect(existsSync(token(dir))).toBe(false);
  });
});

describe("approve needs files for an issue link (#125 AC4)", () => {
  const run = (dir: string, ...args: string[]) =>
    spawnSync(process.execPath, [cli, ...args], { cwd: dir, encoding: "utf8" });

  it("refuses an issue link without files and writes no token (#125 AC4)", () => {
    const dir = root();
    const r = run(dir, "approve", ISSUE);
    expect(r.status).not.toBe(0);
    expect(r.stderr.trim()).not.toBe("");
    expect(existsSync(token(dir))).toBe(false);
  });

  it("accepts a dispute-comment link without files (#125 AC4)", () => {
    const dir = root();
    expect(run(dir, "approve", `${ISSUE}#issuecomment-123456789`).status).toBe(0);
    expect(existsSync(token(dir))).toBe(true);
  });
});
