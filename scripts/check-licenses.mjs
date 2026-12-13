#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT
//
// Fails if any production dependency uses a licence outside the allow-list.
// Input: `pnpm licenses list --prod --json` on stdin (keys = licence expressions).
// Usage: pnpm licenses list --prod --json | node scripts/check-licenses.mjs

const ALLOWED = new Set([
  "MIT",
  "MIT-0",
  "ISC",
  "0BSD",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "Apache-2.0",
  "CC0-1.0",
  "BlueOak-1.0.0",
  "Unlicense",
  // For fonts (Bodoni Moda, Jost); our own code stays MIT.
  "OFL-1.1",
]);

// Packages checked by hand, with the reason. Keep this list short.
const REVIEWED = new Map([
  // ["package-name", "reason, date"],
]);

/**
 * true if an SPDX expression is satisfiable with allowed licences
 * @param {string} expression
 * @returns {boolean}
 */
function allowed(expression) {
  const expr = expression.replace(/[()]/g, " ").trim();
  if (/\sOR\s/i.test(expr)) return expr.split(/\s+OR\s+/i).some(allowed);
  if (/\sAND\s/i.test(expr)) return expr.split(/\s+AND\s+/i).every(allowed);
  return ALLOWED.has(expr.replace(/\+$/, ""));
}

const input = await new Promise((resolve) => {
  let data = "";
  process.stdin.on("data", (chunk) => (data += chunk));
  process.stdin.on("end", () => resolve(data));
});

const byLicense = JSON.parse(input || "{}");
const problems = [];

for (const [license, packages] of Object.entries(byLicense)) {
  if (allowed(license)) continue;
  for (const pkg of packages) {
    if (REVIEWED.has(pkg.name)) continue;
    problems.push(`${pkg.name}@${(pkg.versions ?? []).join(",")}: ${license}`);
  }
}

if (problems.length > 0) {
  console.error("Dependencies with licences outside the allow-list:");
  for (const p of problems) console.error(`  - ${p}`);
  console.error("Replace the dependency, or review it and add it to REVIEWED with a reason.");
  process.exit(1);
}
console.log(`Licence check passed (${Object.keys(byLicense).length} licence expressions).`);
