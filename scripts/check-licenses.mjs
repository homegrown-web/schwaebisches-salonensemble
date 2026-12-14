#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT
//
// Fails if any production dependency uses a licence outside the allow-list in
// scripts/allowed-licenses.json. Where the list comes from and how it changes:
// docs/adr/0007-licence-allow-list.md.
//
// Input: `pnpm licenses list --prod --json` on stdin (keys = licence expressions).
// Usage: pnpm -r licenses list --prod --json | node scripts/check-licenses.mjs

import { readFileSync, realpathSync } from "node:fs";
import { argv, exit, stdin } from "node:process";
import { fileURLToPath } from "node:url";

/** Blue Oak ratings we accept; "Lead" is permissive but legally unclear. */
const ACCEPTED_RATINGS = new Set(["Model", "Gold", "Silver", "Bronze"]);

/**
 * @typedef {{ allowed: Set<string>, reviewed: Set<string> }} Policy
 * @typedef {Record<string, { name: string, versions?: string[] }[]>} ByLicense
 */

/**
 * Validates the parsed allowed-licenses.json and returns the policy.
 * @param {unknown} json
 * @returns {Policy}
 */
export function loadPolicy(json) {
  if (!isObject(json) || !Array.isArray(json.licenses)) {
    throw new Error("Policy needs a `licenses` array");
  }
  const allowed = new Set();
  for (const entry of json.licenses) {
    if (!isObject(entry) || typeof entry.id !== "string" || entry.id === "") {
      throw new Error(`Licence entry without id: ${JSON.stringify(entry)}`);
    }
    const { id, basis } = entry;
    if (basis === "blue-oak") {
      if (typeof entry.rating !== "string" || !ACCEPTED_RATINGS.has(entry.rating)) {
        throw new Error(
          `${id}: Blue Oak rating must be one of ${[...ACCEPTED_RATINGS].join(", ")}`,
        );
      }
    } else if (basis === "reason") {
      if (typeof entry.reason !== "string" || entry.reason.trim() === "") {
        throw new Error(`${id}: a licence allowed for a reason needs that reason`);
      }
    } else {
      throw new Error(`${id}: basis must be "blue-oak" or "reason"`);
    }
    if (allowed.has(id)) throw new Error(`${id} is listed twice`);
    allowed.add(id);
  }

  const reviewed = new Set();
  for (const entry of Array.isArray(json.reviewed) ? json.reviewed : []) {
    if (
      !isObject(entry) ||
      typeof entry.package !== "string" ||
      typeof entry.reason !== "string" ||
      entry.reason.trim() === "" ||
      typeof entry.date !== "string"
    ) {
      throw new Error(`Reviewed entry needs package, reason and date: ${JSON.stringify(entry)}`);
    }
    reviewed.add(entry.package);
  }
  return { allowed, reviewed };
}

/**
 * Problems for every package whose licence expression the policy does not
 * allow; reviewed packages pass.
 * @param {ByLicense} byLicense
 * @param {Policy} policy
 * @returns {string[]}
 */
export function findViolations(byLicense, policy) {
  const problems = [];
  for (const [license, packages] of Object.entries(byLicense)) {
    if (satisfies(license, policy.allowed)) continue;
    for (const pkg of packages) {
      if (policy.reviewed.has(pkg.name)) continue;
      problems.push(`${pkg.name}@${(pkg.versions ?? []).join(",")}: ${license}`);
    }
  }
  return problems;
}

/**
 * true if an SPDX expression is satisfiable with allowed licences. AND binds
 * tighter than OR; parentheses group. A malformed expression is never allowed.
 * @param {string} expression
 * @param {Set<string>} allowed
 * @returns {boolean}
 */
function satisfies(expression, allowed) {
  const tokens = expression.match(/\(|\)|[^\s()]+/g) ?? [];
  let pos = 0;
  /** @returns {boolean} */
  const orExpr = () => {
    let value = andExpr();
    while (/^OR$/i.test(tokens[pos] ?? "")) {
      pos++;
      const right = andExpr();
      value = value || right;
    }
    return value;
  };
  /** @returns {boolean} */
  const andExpr = () => {
    let value = term();
    while (/^AND$/i.test(tokens[pos] ?? "")) {
      pos++;
      const right = term();
      value = value && right;
    }
    return value;
  };
  /** @returns {boolean} */
  const term = () => {
    const token = tokens[pos++];
    if (token === "(") {
      const value = orExpr();
      if (tokens[pos++] !== ")") throw new SyntaxError("unbalanced parentheses");
      return value;
    }
    if (token === undefined || token === ")" || /^(AND|OR)$/i.test(token)) {
      throw new SyntaxError(`unexpected ${token ?? "end"}`);
    }
    return allowed.has(token.replace(/\+$/, ""));
  };
  try {
    const value = orExpr();
    return pos === tokens.length && value;
  } catch {
    return false;
  }
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Run only when executed, not when imported. Compare real paths: a symlinked
// checkout must not skip the check silently.
if (argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(argv[1])) {
  if (stdin.isTTY) {
    console.error("Usage: pnpm -r licenses list --prod --json | node scripts/check-licenses.mjs");
    exit(2);
  }
  const policy = loadPolicy(
    JSON.parse(readFileSync(new URL("./allowed-licenses.json", import.meta.url), "utf8")),
  );
  const input = await new Promise((resolve) => {
    let data = "";
    stdin.on("data", (chunk) => (data += chunk));
    stdin.on("end", () => resolve(data));
  });
  /** @type {ByLicense} */
  const byLicense = JSON.parse(String(input) || "{}");
  const problems = findViolations(byLicense, policy);

  if (problems.length > 0) {
    console.error("Dependencies with licences outside the allow-list:");
    for (const p of problems) console.error(`  - ${p}`);
    console.error(
      "Replace the dependency, or review it and add it to `reviewed` in " +
        "scripts/allowed-licenses.json with a reason (docs/adr/0007-licence-allow-list.md).",
    );
    exit(1);
  }
  console.log(`Licence check passed (${Object.keys(byLicense).length} licence expressions).`);
}
