#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT
//
// Lifts the local test lock for one owner-approved test change (/flag-test
// step 5, issue #35). The token holds the link to the approved dispute;
// .claude/hooks/tests-lock.sh lets test edits through while it exists. The
// commit still needs `Test-Change-Approved: <link>` for CI's test-lock check.
// A dispute-comment link unlocks every test file. An issue link (ADR 0010,
// rule 3; #125) unlocks only the files the issue names, listed after it.
//
// CLI: node scripts/test-change-approval.mjs approve <dispute-url>
//      node scripts/test-change-approval.mjs approve <issue-url> <file> [<file> …]
//      node scripts/test-change-approval.mjs release

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { argv, cwd, exit, stderr } from "node:process";
import { isMain } from "./is-main.mjs";

/** Same pattern as the hook: an issue or issue comment of this repo. */
export const DISPUTE_URL =
  /^https:\/\/github\.com\/homegrown-web\/schwaebisches-salonensemble\/issues\/\d+(#issuecomment-\d+)?$/;

/** A link to an issue itself, not to one of its comments. */
const ISSUE_ONLY = /\/issues\/\d+$/;

/** @param {string} root */
const tokenPath = (root) => join(root, ".claude/state/test-change-approved");

/**
 * Writes the approval token after checking the link: the URL on the first
 * line, then one repo-relative file per line for an issue link.
 * @param {string} url
 * @param {string} root
 * @param {string[]} [files] the test files the issue names; required for an issue link
 */
export function approve(url, root, files = []) {
  if (!DISPUTE_URL.test(url)) {
    throw new Error(`not a dispute link of this repository: ${JSON.stringify(url)}`);
  }
  if (ISSUE_ONLY.test(url) && files.length === 0) {
    throw new Error("an issue link needs the test files the issue names (ADR 0010, rule 3)");
  }
  mkdirSync(join(root, ".claude/state"), { recursive: true });
  // Repo-relative, as the hook compares them with the edited path.
  const named = files.map((file) => relative(root, resolve(root, file)));
  writeFileSync(tokenPath(root), [url, ...named].join("\n") + "\n");
}

/**
 * Removes the approval token; the lock applies again.
 * @param {string} root
 */
export function release(root) {
  rmSync(tokenPath(root), { force: true });
}

if (isMain(import.meta.url)) {
  const [command, url, ...files] = argv.slice(2);
  try {
    if (command === "approve") approve(url ?? "", cwd(), files);
    else if (command === "release") release(cwd());
    else throw new Error("usage: test-change-approval.mjs approve <url> [<file> …] | release");
  } catch (error) {
    stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    exit(1);
  }
}
