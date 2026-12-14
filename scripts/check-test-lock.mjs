#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT
//
// CI check for pull requests into dev (issue #23). Two rules that used to be
// enforced only by prompts:
// - After the tester's `test(...)` commit, existing test files stay locked:
//   a later commit that modifies, deletes or renames one fails the check,
//   unless its message carries `Test-Change-Approved: <link>` (the approved
//   /flag-test dispute). New test files are allowed.
// - Changes to guardrails (agent settings, workflows, the command guard,
//   this check, a11y exceptions) are listed as warnings for the human merge.
//
// CLI: node scripts/check-test-lock.mjs <base-ref>   (e.g. origin/dev)

import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { argv, env, exit, stdout } from "node:process";
import { fileURLToPath } from "node:url";

/** Same patterns as .claude/hooks/tests-lock.sh. */
const TEST_FILE = /\.(test|spec)\.ts$|(^|\/)e2e\/|(^|\/)fixtures\//;

/** Paths a change must not loosen without the owner noticing. */
const GUARDRAIL =
  /^(\.claude\/|\.github\/|scripts\/guard-command\.mjs$|scripts\/check-test-lock\.mjs$|site\/tests\/a11y-exceptions\.ts$)/;

/** `test:`, `test(scope):`, optionally with `!` before the colon. */
const TEST_SUBJECT = /^test(\([^)]*\))?!?:/;

/** A trailer line with a non-empty value. */
const APPROVED = /^Test-Change-Approved:[ \t]*\S/m;

/**
 * @typedef {{ status: "A" | "M" | "D" | "R", path: string, oldPath?: string }} FileChange
 * @typedef {{ sha: string, subject: string, body: string, files: FileChange[] }} Commit
 * @typedef {{ sha: string, subject: string, path: string }} Violation
 */

/**
 * @param {Commit[]} commits oldest first
 * @returns {{ violations: Violation[], guardrails: string[] }}
 */
export function checkCommits(commits) {
  /** @type {Violation[]} */
  const violations = [];
  /** @type {Set<string>} */
  const guardrails = new Set();
  const lockIndex = commits.findIndex((c) => TEST_SUBJECT.test(c.subject));

  commits.forEach((commit, index) => {
    for (const file of commit.files) {
      for (const path of [file.oldPath, file.path]) {
        if (path !== undefined && GUARDRAIL.test(path)) guardrails.add(path);
      }
    }
    if (lockIndex === -1 || index <= lockIndex || APPROVED.test(commit.body)) return;
    for (const file of commit.files) {
      if (file.status === "A") continue;
      const lockedPath = file.status === "R" ? (file.oldPath ?? file.path) : file.path;
      if (TEST_FILE.test(lockedPath)) {
        violations.push({ sha: commit.sha, subject: commit.subject, path: lockedPath });
      }
    }
  });

  return { violations, guardrails: [...guardrails].sort() };
}

/**
 * Parses `git log --reverse --no-merges --format=%x1e%H%x1f%s%x1f%b%x1f --name-status`.
 * @param {string} text
 * @returns {Commit[]}
 */
export function parseGitLog(text) {
  return text
    .split("\x1e")
    .filter((record) => record.trim() !== "")
    .map((record) => {
      const [sha = "", subject = "", body = "", rest = ""] = record.split("\x1f");
      /** @type {FileChange[]} */
      const files = [];
      for (const line of rest.split("\n")) {
        if (line.trim() === "") continue;
        const [code = "", first = "", second] = line.split("\t");
        const kind = code.charAt(0);
        if (kind === "R" && second !== undefined) {
          files.push({ status: "R", oldPath: first, path: second });
        } else if (kind === "C" && second !== undefined) {
          files.push({ status: "A", path: second });
        } else if (kind === "A" || kind === "D") {
          files.push({ status: kind, path: first });
        } else {
          // M, T (type change) and anything unexpected count as a modification.
          files.push({ status: "M", path: first });
        }
      }
      return { sha: sha.trim(), subject, body, files };
    });
}

if (argv[1] && fileURLToPath(import.meta.url) === argv[1]) {
  const base = argv[2] ?? "origin/dev";
  const log = execFileSync(
    "git",
    [
      // Unquoted paths, so non-ASCII test file names still match TEST_FILE.
      "-c",
      "core.quotePath=false",
      "log",
      "--reverse",
      "--no-merges",
      "--format=%x1e%H%x1f%s%x1f%b%x1f",
      "--name-status",
      `${base}..HEAD`,
    ],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  const { violations, guardrails } = checkCommits(parseGitLog(log));

  for (const v of violations) {
    stdout.write(
      `::error file=${v.path}::Test file changed after the test commit in ${v.sha.slice(0, 7)} ` +
        `"${v.subject}". Use /flag-test; an approved change carries "Test-Change-Approved: <link>".\n`,
    );
  }
  for (const path of guardrails) {
    stdout.write(`::warning file=${path}::This PR changes a guardrail: ${path}\n`);
  }
  if (env["GITHUB_STEP_SUMMARY"]) {
    const lines = ["### Test lock and guardrails", ""];
    lines.push(
      violations.length === 0
        ? "- Test lock: no locked test file changed."
        : `- Test lock: ${violations.length} change(s) to locked test files without approval.`,
    );
    lines.push(
      guardrails.length === 0
        ? "- Guardrails: unchanged."
        : `- Guardrails changed:\n${guardrails.map((p) => `  - \`${p}\``).join("\n")}`,
    );
    appendFileSync(env["GITHUB_STEP_SUMMARY"], lines.join("\n") + "\n");
  }
  exit(violations.length > 0 ? 1 : 0);
}
