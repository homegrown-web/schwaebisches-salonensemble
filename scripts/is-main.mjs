// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT
//
// Decides whether a script runs as the entry point or is imported. Shared by
// every CLI in scripts/ (issue #69).

import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * true when `entry` (usually `process.argv[1]`) is the module at `moduleUrl`
 * (`import.meta.url`). Compares real paths: Node resolves symlinks in the
 * module URL but not in `argv[1]`, so a plain comparison would skip the CLI
 * silently when the script is called through a symlinked directory.
 * @param {string} moduleUrl
 * @param {string | undefined} [entry]
 * @returns {boolean}
 */
export function isMain(moduleUrl, entry) {
  if (!entry) return false;
  try {
    return realpathSync(fileURLToPath(moduleUrl)) === realpathSync(entry);
  } catch {
    return false;
  }
}
