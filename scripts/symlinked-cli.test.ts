import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = dirname(scriptsDir);

let dir: string;
let link: string;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "cli-link-"));
  link = join(dir, "scripts");
  symlinkSync(scriptsDir, link, "dir");
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const run = (script: string, args: string[], opts: { input?: string; env?: object } = {}) =>
  spawnSync("node", [script, ...args], {
    encoding: "utf8",
    cwd: repoRoot,
    input: opts.input ?? "",
    env: { ...process.env, ...opts.env },
  });

describe("command guard through a symlinked path (AC1)", () => {
  const input = JSON.stringify({
    tool_input: { command: "git push --force origin feat/x" },
    cwd: repoRoot,
  });

  it("refuses a force push exactly as when invoked directly (AC1)", () => {
    const direct = run(join(scriptsDir, "guard-command.mjs"), [], { input });
    const viaLink = run(join(link, "guard-command.mjs"), [], { input });
    expect(direct.stdout).not.toBe("");
    expect(JSON.parse(viaLink.stdout)).toEqual(JSON.parse(direct.stdout));
    expect(viaLink.stdout).toContain("deny");
  });
});

describe("check-budgets through a symlinked path (AC2)", () => {
  it("exits 2 with a usage line without a directory (AC2)", () => {
    const direct = run(join(scriptsDir, "check-budgets.mjs"), []);
    const viaLink = run(join(link, "check-budgets.mjs"), []);
    expect(direct.status).toBe(2);
    expect(viaLink.status).toBe(2);
    expect(viaLink.stderr).toBe(direct.stderr);
    expect(viaLink.stderr).toMatch(/usage/i);
  });

  it("exits 1 and names the violation for a directory over budget (AC2)", () => {
    const dist = join(dir, "dist");
    mkdirSync(dist);
    writeFileSync(join(dist, "index.html"), "x");
    writeFileSync(join(dist, "clip.mp4"), "x");
    const direct = run(join(scriptsDir, "check-budgets.mjs"), [dist]);
    const viaLink = run(join(link, "check-budgets.mjs"), [dist]);
    expect(direct.status).toBe(1);
    expect(viaLink.status).toBe(1);
    expect(viaLink.stderr).toBe(direct.stderr);
    expect(viaLink.stderr).toContain("clip.mp4");
  });
});

describe("check-test-lock through a symlinked path (AC2)", () => {
  it("runs the check and writes its run summary like a direct call (AC2)", () => {
    const summaries = ["direct", "link"].map((name) => join(dir, `summary-${name}.md`));
    const direct = run(join(scriptsDir, "check-test-lock.mjs"), ["HEAD"], {
      env: { GITHUB_STEP_SUMMARY: summaries[0] },
    });
    const viaLink = run(join(link, "check-test-lock.mjs"), ["HEAD"], {
      env: { GITHUB_STEP_SUMMARY: summaries[1] },
    });
    expect(direct.status).toBe(0);
    expect(viaLink.status).toBe(direct.status);
    expect(viaLink.stdout).toBe(direct.stdout);
    const expected = readFileSync(summaries[0] as string, "utf8");
    expect(expected).not.toBe("");
    expect(readFileSync(summaries[1] as string, "utf8")).toBe(expected);
  });
});
