import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const hook = join(repoRoot, ".claude/hooks/guard-bash.sh");
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function runHook(stub: string, command: string) {
  const project = mkdtempSync(join(tmpdir(), "hook-"));
  dirs.push(project);
  mkdirSync(join(project, "scripts"));
  writeFileSync(join(project, "scripts/guard-command.mjs"), stub);
  const result = spawnSync("bash", [hook], {
    encoding: "utf8",
    input: JSON.stringify({ tool_name: "Bash", tool_input: { command } }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: project },
  });
  return result.stdout;
}

const stubs = {
  exits: "process.exit(3);\n",
  throws: 'throw new Error("boom");\n',
  brokenImport: 'import "./does-not-exist.mjs";\n',
};
const decision = (kind: string, reason: string) =>
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: kind,
      permissionDecisionReason: reason,
    },
  });

describe("guard failure on push or GitHub API call (AC4)", () => {
  for (const [name, stub] of Object.entries(stubs)) {
    for (const command of ["git push origin feature", "gh api repos/x/y/issues"]) {
      it(`asks when the guard ${name}: ${command} (AC4)`, () => {
        const out = JSON.parse(runHook(stub, command));
        expect(out.hookSpecificOutput.permissionDecision).toBe("ask");
        expect(out.hookSpecificOutput.permissionDecisionReason).toMatch(/fail|error|crash|load/i);
      });
    }
  }
});

describe("guard failure on other commands (AC5)", () => {
  for (const [name, stub] of Object.entries(stubs)) {
    it(`gives no decision when the guard ${name} (AC5)`, () => {
      expect(runHook(stub, "ls -la").trim()).toBe("");
    });
  }
});

describe("normal guard run is passed through (AC6)", () => {
  for (const kind of ["deny", "ask", "allow"]) {
    it(`passes on a ${kind} decision unchanged (AC6)`, () => {
      const json = decision(kind, "because");
      const out = runHook(
        `process.stdout.write(${JSON.stringify(json)});\n`,
        "git push origin dev",
      );
      expect(JSON.parse(out)).toEqual(JSON.parse(json));
    });
  }

  it("gives no decision when the guard has no objection (AC6)", () => {
    expect(runHook("", "git push origin dev").trim()).toBe("");
  });
});
