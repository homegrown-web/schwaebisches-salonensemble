import { describe, expect, it } from "vitest";
import { checkCommits, parseGitLog } from "./check-test-lock.mjs";

type Status = "A" | "M" | "D" | "R";
type File = { status: Status; path: string; oldPath?: string };

function commit(
  sha: string,
  subject: string,
  files: File[],
  body = "",
): { sha: string; subject: string; body: string; files: File[] } {
  return { sha, subject, body, files };
}

const testCommit = commit("t1", "test(form): rejects bad input", [
  { status: "A", path: "site/e2e/form.spec.ts" },
]);

describe("checkCommits: test lock", () => {
  it("flags a later commit that modifies an existing test file (AC1)", () => {
    const r = checkCommits([
      testCommit,
      commit("c2", "feat(form): implement", [{ status: "M", path: "site/e2e/form.spec.ts" }]),
    ]);
    expect(r.violations).toEqual([
      { sha: "c2", subject: "feat(form): implement", path: "site/e2e/form.spec.ts" },
    ]);
  });

  it("flags deletes and renames of test files, by old path too (AC1)", () => {
    const r = checkCommits([
      testCommit,
      commit("c2", "refactor: tidy", [
        { status: "D", path: "scripts/a.test.ts" },
        {
          status: "R",
          oldPath: "site/e2e/form.spec.ts",
          path: "site/src/form.ts",
        },
      ]),
    ]);
    expect(r.violations.map((v) => v.path).sort()).toEqual([
      "scripts/a.test.ts",
      "site/e2e/form.spec.ts",
    ]);
    expect(r.violations.every((v) => v.sha === "c2")).toBe(true);
  });

  it("treats *.test.ts, *.spec.ts, e2e/ and fixtures/ as test files (AC1)", () => {
    const paths = [
      "packages/core/src/x.test.ts",
      "site/tests/y.spec.ts",
      "site/e2e/support/helper.ts",
      "site/tests/fixtures/data.json",
    ];
    const r = checkCommits([
      testCommit,
      commit(
        "c2",
        "fix: x",
        paths.map((path) => ({ status: "M" as const, path })),
      ),
    ]);
    expect(r.violations.map((v) => v.path).sort()).toEqual([...paths].sort());
  });

  it("allows adding new test files and changing non-test files (AC1)", () => {
    const r = checkCommits([
      testCommit,
      commit("c2", "feat: more", [
        { status: "A", path: "site/e2e/new.spec.ts" },
        { status: "M", path: "site/src/form.ts" },
      ]),
    ]);
    expect(r.violations).toEqual([]);
  });

  it("accepts a Test-Change-Approved trailer with a value (AC1)", () => {
    const r = checkCommits([
      testCommit,
      commit(
        "c2",
        "fix: adjust",
        [{ status: "M", path: "site/e2e/form.spec.ts" }],
        "Why.\n\nTest-Change-Approved: https://github.com/o/r/issues/1#issuecomment-2\n",
      ),
    ]);
    expect(r.violations).toEqual([]);
  });

  it("rejects an empty or missing-value trailer (AC1)", () => {
    for (const body of ["Test-Change-Approved:", "Test-Change-Approved:   \n"]) {
      const r = checkCommits([
        testCommit,
        commit("c2", "fix: adjust", [{ status: "M", path: "a.test.ts" }], body),
      ]);
      expect(r.violations).toHaveLength(1);
    }
  });

  it("does not check the test commit itself or commits before it (AC2)", () => {
    const r = checkCommits([
      commit("c0", "feat: early", [{ status: "M", path: "a.test.ts" }]),
      commit("t1", "test: lock", [
        { status: "M", path: "a.test.ts" },
        { status: "D", path: "b.spec.ts" },
      ]),
    ]);
    expect(r.violations).toEqual([]);
  });

  it("checks nothing without a test commit (AC2)", () => {
    const r = checkCommits([
      commit("c1", "feat: x", [{ status: "M", path: "a.test.ts" }]),
      commit("c2", "testing: not a test commit", [{ status: "D", path: "a.test.ts" }]),
    ]);
    expect(r.violations).toEqual([]);
  });

  it("recognises test subjects with scope and bang (AC2)", () => {
    for (const subject of ["test: a", "test(x): a", "test!: a", "test(x)!: a"]) {
      const r = checkCommits([
        commit("t", subject, []),
        commit("c", "fix: y", [{ status: "M", path: "a.test.ts" }]),
      ]);
      expect(r.violations, subject).toHaveLength(1);
    }
  });

  it("does not treat other subjects as test commits (AC2)", () => {
    for (const subject of ["tests: a", "feat(test): a", "test a", "Test: a"]) {
      const r = checkCommits([
        commit("t", subject, []),
        commit("c", "fix: y", [{ status: "M", path: "a.test.ts" }]),
      ]);
      expect(r.violations, subject).toEqual([]);
    }
  });
});

describe("checkCommits: approvals scoped by link (#125)", () => {
  const ISSUE = "https://github.com/homegrown-web/schwaebisches-salonensemble/issues/125";
  const COMMENT = `${ISSUE}#issuecomment-987654321`;
  const tester = commit("t1", "test(form): lock", [
    { status: "A", path: "site/e2e/form.spec.ts" },
    { status: "M", path: "scripts/older.test.ts" },
  ]);
  const approved = (path: string, link: string) =>
    commit("c2", "fix: adjust", [{ status: "M", path }], `Why.\n\nTest-Change-Approved: ${link}\n`);

  it.each(["site/e2e/form.spec.ts", "scripts/older.test.ts"])(
    "an issue link does not unlock %s, which the test commit added or changed (#125 AC1)",
    (path) => {
      const r = checkCommits([tester, approved(path, ISSUE)]);
      expect(r.violations).toEqual([{ sha: "c2", subject: "fix: adjust", path }]);
    },
  );

  it("a dispute-comment link unlocks a file the test commit added (#125 AC1)", () => {
    const r = checkCommits([tester, approved("site/e2e/form.spec.ts", COMMENT)]);
    expect(r.violations).toEqual([]);
  });

  it("an issue link unlocks an older test file the test commit did not touch (#125 AC2)", () => {
    const r = checkCommits([tester, approved("site/e2e/header.spec.ts", ISSUE)]);
    expect(r.violations).toEqual([]);
  });
});

describe("checkCommits: guardrails", () => {
  it("lists guardrail paths sorted and unique, both paths for renames, without violations (AC3)", () => {
    const r = checkCommits([
      commit("c1", "chore: ci", [
        { status: "M", path: ".github/workflows/ci.yml" },
        { status: "M", path: ".claude/settings.json" },
        { status: "M", path: "site/src/index.ts" },
      ]),
      commit("c2", "chore: more", [
        { status: "M", path: ".github/workflows/ci.yml" },
        { status: "M", path: "scripts/guard-command.mjs" },
        { status: "M", path: "scripts/check-test-lock.mjs" },
        { status: "A", path: "site/tests/a11y-exceptions.ts" },
        {
          status: "R",
          oldPath: ".claude/rules/old.md",
          path: "docs/new.md",
        },
      ]),
    ]);
    expect(r.violations).toEqual([]);
    expect(r.guardrails).toEqual([
      ".claude/rules/old.md",
      ".claude/settings.json",
      ".github/workflows/ci.yml",
      "scripts/check-test-lock.mjs",
      "scripts/guard-command.mjs",
      "site/tests/a11y-exceptions.ts",
    ]);
  });

  it("reports guardrails even for the test commit and without one (AC3)", () => {
    const r = checkCommits([
      commit("c1", "feat: x", [{ status: "D", path: ".claude/hooks/a.sh" }]),
    ]);
    expect(r.guardrails).toEqual([".claude/hooks/a.sh"]);
  });

  it("returns empty lists for no commits (AC2)", () => {
    expect(checkCommits([])).toEqual({ violations: [], guardrails: [] });
  });
});

describe("parseGitLog", () => {
  const RS = "\x1e";
  const US = "\x1f";

  it("parses commits, bodies and name-status lines (AC1)", () => {
    const text =
      `${RS}aaa${US}test(x): spec${US}${US}\n\nA\tsite/e2e/x.spec.ts\n` +
      `${RS}bbb${US}fix: y${US}Line one\n\nTest-Change-Approved: http://x${US}\n\n` +
      `M\tsite/e2e/x.spec.ts\nD\told.test.ts\n`;
    const commits = parseGitLog(text);
    expect(commits).toHaveLength(2);
    expect(commits[0]).toMatchObject({
      sha: "aaa",
      subject: "test(x): spec",
      files: [{ status: "A", path: "site/e2e/x.spec.ts" }],
    });
    expect(commits[1]!.sha).toBe("bbb");
    expect(commits[1]!.body).toContain("Test-Change-Approved: http://x");
    expect(commits[1]!.files).toEqual([
      { status: "M", path: "site/e2e/x.spec.ts" },
      { status: "D", path: "old.test.ts" },
    ]);
  });

  it("maps R<score>, C<score> and T statuses (AC1)", () => {
    const text =
      `${RS}aaa${US}fix: z${US}${US}\n\n` +
      `R087\told/a.ts\tnew/a.ts\nC100\tsrc.ts\tcopy.ts\nT\tlink.ts\n`;
    expect(parseGitLog(text)[0]!.files).toEqual([
      { status: "R", oldPath: "old/a.ts", path: "new/a.ts" },
      { status: "A", path: "copy.ts" },
      { status: "M", path: "link.ts" },
    ]);
  });

  it("handles commits without files and empty input (AC1)", () => {
    expect(parseGitLog("")).toEqual([]);
    const c = parseGitLog(`${RS}aaa${US}chore: empty${US}${US}\n`);
    expect(c).toHaveLength(1);
    expect(c[0]!.files).toEqual([]);
  });

  it("feeds checkCommits end to end (AC1)", () => {
    const text =
      `${RS}aaa${US}test: lock${US}${US}\n\nA\ta.test.ts\n` +
      `${RS}bbb${US}fix: q${US}${US}\n\nM\ta.test.ts\n`;
    expect(checkCommits(parseGitLog(text)).violations).toEqual([
      { sha: "bbb", subject: "fix: q", path: "a.test.ts" },
    ]);
  });
});
