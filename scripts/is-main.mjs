// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT
//
// Decides whether a script runs as the entry point or is imported. Shared by
// every CLI in scripts/ (issue #69).

import { realpathSync } from "node:fs";
import { argv } from "node:process";
import { fileURLToPath } from "node:url";

/**
 * true when `entry` (default: `process.argv[1]`) is the module at
 * `moduleUrl` (`import.meta.url`). Compares real paths: Node resolves
 * symlinks in the module URL but not in `argv[1]`, so a plain comparison
 * would skip the CLI silently when the script is called through a symlinked
 * directory. False when there is no entry (`node -e`) or it cannot be resolved.
 * @param {string} moduleUrl
 * @param {string | undefined} [entry]
 * @returns {boolean}
 */
export function isMain(moduleUrl, entry = argv[1]) {
  if (!entry) return false;
  try {
    return realpathSync(fileURLToPath(moduleUrl)) === realpathSync(entry);
  } catch {
    return false;
  }
}
