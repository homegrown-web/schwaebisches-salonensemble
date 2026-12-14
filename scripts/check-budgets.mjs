#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT
//
// Build budgets for the static output: total client JS, image size, and no
// uncompressed audio or video files. Usage: node scripts/check-budgets.mjs site/dist

import { readdirSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { argv, exit } from "node:process";
import { fileURLToPath } from "node:url";

const KiB = 1024;
const MiB = 1024 * KiB;

/** Total size of all client JavaScript (docs/reference.md, Quality gates). */
export const MAX_JS_BYTES = 30 * KiB;
/** Size limit for a single image. */
export const MAX_IMAGE_BYTES = 5 * MiB;

const JS = new Set([".js", ".mjs"]);
const IMAGES = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".svg"]);
// WAV masters and videos never belong in the build: audio is compressed,
// video comes from YouTube (two-click consent).
const FORBIDDEN_MEDIA = new Set([".wav", ".mp4", ".mov", ".m4v", ".webm", ".mkv", ".avi"]);

/**
 * @param {string} dir
 * @returns {string[]} absolute paths of all files below `dir`
 */
function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });
}

/**
 * Returns one message per budget violation in `distDir`; empty when all pass.
 * @param {string} distDir
 * @returns {string[]}
 */
export function checkBudgets(distDir) {
  /** @type {string[]} */
  const violations = [];
  let jsBytes = 0;

  for (const file of listFiles(distDir)) {
    const ext = extname(file).toLowerCase();
    const name = relative(distDir, file);
    const { size } = statSync(file);

    if (JS.has(ext)) jsBytes += size;
    if (IMAGES.has(ext) && size > MAX_IMAGE_BYTES) {
      violations.push(`Image over ${MAX_IMAGE_BYTES / MiB} MiB: ${name} (${size} bytes)`);
    }
    if (FORBIDDEN_MEDIA.has(ext)) {
      violations.push(`Audio/video file not allowed in the build: ${name}`);
    }
  }

  if (jsBytes > MAX_JS_BYTES) {
    violations.push(`Client JS over ${MAX_JS_BYTES / KiB} KiB: ${jsBytes} bytes in total`);
  }
  return violations;
}

if (argv[1] === fileURLToPath(import.meta.url)) {
  const distDir = argv[2];
  if (!distDir) {
    console.error("Usage: node scripts/check-budgets.mjs <dist-dir>");
    exit(2);
  }
  const violations = checkBudgets(distDir);
  if (violations.length > 0) {
    console.error("Build budgets exceeded:");
    for (const v of violations) console.error(`  - ${v}`);
    exit(1);
  }
  console.log(`Build budgets passed (${distDir}).`);
}
