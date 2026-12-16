#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT
//
// Lifts the local test lock for one owner-approved test change (/flag-test
// step 5, issue #35). The token holds the link to the approved dispute;
// .claude/hooks/tests-lock.sh lets test edits through while it exists. The
// commit still needs `Test-Change-Approved: <link>` for CI's test-lock check.
//
// CLI: node scripts/test-change-approval.mjs approve <dispute-url>
//      node scripts/test-change-approval.mjs release

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { argv, cwd, exit, stderr } from "node:process";
import { isMain } from "./is-main.mjs";

/** Same pattern as the hook: an issue or issue comment of this repo. */
export const DISPUTE_URL =
  /^https:\/\/github\.com\/homegrown-web\/schwaebisches-salonensemble\/issues\/\d+(#issuecomment-\d+)?$/;

/** @param {string} root */
const tokenPath = (root) => join(root, ".claude/state/test-change-approved");

/**
 * Writes the approval token after checking the dispute link.
 * @param {string} url
 * @param {string} root
 */
export function approve(url, root) {
  if (!DISPUTE_URL.test(url)) {
    throw new Error(`not a dispute link of this repository: ${JSON.stringify(url)}`);
  }
  mkdirSync(join(root, ".claude/state"), { recursive: true });
  writeFileSync(tokenPath(root), `${url}\n`);
}

/**
 * Removes the approval token; the lock applies again.
 * @param {string} root
 */
export function release(root) {
  rmSync(tokenPath(root), { force: true });
}

if (isMain(import.meta.url)) {
  const [command, url] = argv.slice(2);
  try {
    if (command === "approve") approve(url ?? "", cwd());
    else if (command === "release") release(cwd());
    else throw new Error("usage: test-change-approval.mjs approve <dispute-url> | release");
  } catch (error) {
    stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    exit(1);
  }
}
