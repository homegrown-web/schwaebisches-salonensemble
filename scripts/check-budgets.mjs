#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT
//
// Build budgets for the static output: total client JS, image size, and no
// audio/video files. Usage: node scripts/check-budgets.mjs site/dist

/**
 * Returns one message per budget violation in `distDir`; empty when all pass.
 * @param {string} _distDir
 * @returns {string[]}
 */
export function checkBudgets(_distDir) {
  // Stub: implemented in issue #3.
  return [];
}
