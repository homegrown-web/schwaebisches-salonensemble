#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT
//
// Decides whether a shell command from a Claude Code session may run without
// asking. Used by the PreToolUse hook .claude/hooks/guard-bash.sh. It covers
// what GitHub does not: force pushes to work branches, merges (the rulesets
// need no approval) and writes to repository settings. Pushes to dev and main
// are refused by the rulesets there, so they are not checked here.
//
// CLI: reads the hook JSON on stdin, prints a hook decision on stdout.

import { readFileSync } from "node:fs";
import { argv, stdout } from "node:process";
import { isMain } from "./is-main.mjs";

/** The only repository Claude may write to through the GitHub API. */
export const REPO = "homegrown-web/schwaebisches-salonensemble";

/** GitHub API writes that need no confirmation (method + path below the repo). */
/** @type {Array<[string, RegExp]>} */
const ALLOWED_WRITES = [
  ["POST", /^issues$/],
  ["PATCH", /^issues\/\d+$/],
  ["POST", /^issues\/\d+\/comments$/],
  ["POST", /^issues\/\d+\/labels$/],
  ["POST", /^pulls$/],
  ["POST", /^pulls\/\d+\/comments$/],
  ["POST", /^pulls\/\d+\/comments\/\d+\/replies$/],
];

/** GitHub API paths that are never written from a session. */
const FORBIDDEN_PATH =
  /(^|\/)(merge|merges|auto_merge|git\/refs|contents|branches|rulesets|actions|environments|hooks|collaborators|keys|deployments|releases|pages|transfer)(\/|$)|^pulls\/\d+\/(merge|reviews)/;

/**
 * @typedef {{ decision: "allow" | "ask" | "deny", reason: string }} Verdict
 * "allow" means: no objection from this guard; the normal permission rules
 * in .claude/settings.json still apply.
 */

/**
 * Splits a command line into simple commands and those into words. Handles
 * single and double quotes and backslashes; enough for the commands Claude
 * writes, and anything it cannot read is treated with suspicion upstream.
 * @param {string} line
 * @returns {string[][]}
 */
export function splitCommands(line) {
  /** @type {string[][]} */
  const commands = [];
  /** @type {string[]} */
  let words = [];
  let word = "";
  let inWord = false;
  /** @type {string | null} */
  let quote = null;

  const endWord = () => {
    if (inWord) words.push(word);
    word = "";
    inWord = false;
  };
  const endCommand = () => {
    endWord();
    if (words.length > 0) commands.push(words);
    words = [];
  };

  for (let i = 0; i < line.length; i++) {
    const c = /** @type {string} */ (line[i]);
    if (quote) {
      if (c === quote) quote = null;
      else if (c === "\\" && quote === '"' && i + 1 < line.length) word += line[++i];
      else word += c;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      inWord = true;
    } else if (c === "\\" && i + 1 < line.length) {
      word += line[++i];
      inWord = true;
    } else if (c === " " || c === "\t") {
      endWord();
    } else if (c === "\n" || c === ";" || c === "|" || c === "&" || c === "(" || c === ")") {
      endCommand();
    } else {
      word += c;
      inWord = true;
    }
  }
  endCommand();
  return commands;
}

/**
 * @param {string[]} words
 * @param {string} name
 * @returns {string[] | null} the words after `<name>`, skipping `env X=1`,
 *   `cd` prefixes are separate commands already
 */
function argsOf(words, name) {
  let i = 0;
  while (
    i < words.length &&
    (words[i] === "env" || /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[i] ?? ""))
  )
    i++;
  return words[i] === name ? words.slice(i + 1) : null;
}

/**
 * @param {string[]} args words after `git`
 * @returns {Verdict | null} null when there is nothing to object to
 */
function checkGit(args) {
  // Skip global options such as -C <dir> or -c key=value.
  let i = 0;
  while (i < args.length && (args[i] ?? "").startsWith("-")) {
    i += args[i] === "-C" || args[i] === "-c" ? 2 : 1;
  }
  const sub = args[i];
  const rest = args.slice(i + 1);

  // `git branch -d` keeps unmerged work by itself; -D does not.
  if (sub === "branch" && rest.some((a) => /^(-D|-f|--force)$/.test(a))) {
    return { decision: "ask", reason: "Forcing a branch change can lose work." };
  }
  if (sub !== "push") return null;

  // Also clusters (-uf), abbreviations (--force-with-l), +refspec, :branch.
  if (rest.some((a) => /^(-[a-zA-Z]*[fd]|--(fo(?!l)|m|al|b|de|pru)|[+:])/.test(a))) {
    return { decision: "deny", reason: "Force, mirror, delete and --all pushes are not allowed." };
  }
  // splitCommands stops at "$(", so flags after a substitution are not seen.
  if (rest.some((a) => a.endsWith("$"))) {
    return { decision: "ask", reason: "Push with a substitution; name the branch instead." };
  }
  if (rest.some((a) => a === "--tags" || a === "--follow-tags")) {
    return { decision: "ask", reason: "Pushing tags needs the owner." };
  }
  return null;
}

/**
 * @param {string[]} args words after `gh`
 * @returns {Verdict}
 */
function checkGh(args) {
  if (args[0] !== "api") {
    // gh issue/pr/repo … use GraphQL (blocked in cloud sessions) or change
    // settings; anything that merges, edits the repo or releases is refused.
    if (
      /^(repo|release|secret|variable|ruleset|workflow)$/.test(args[0] ?? "") ||
      (args[0] === "pr" && args[1] === "merge")
    ) {
      return {
        decision: "deny",
        reason: `gh ${args[0]} ${args[1] ?? ""} is not allowed from a session.`,
      };
    }
    return { decision: "allow", reason: "" };
  }

  /** @type {string | null} */
  let method = null;
  let hasFields = false;
  /** @type {string | null} */
  let path = null;
  for (let i = 1; i < args.length; i++) {
    const a = args[i] ?? "";
    if (a === "--method" || a === "-X") method = (args[++i] ?? "").toUpperCase();
    else if (a.startsWith("--method=")) method = a.slice(9).toUpperCase();
    else if (/^-X[A-Za-z]+$/.test(a)) method = a.slice(2).toUpperCase();
    else if (/^(-f|-F|--field|--raw-field|--input)$/.test(a)) {
      hasFields = true;
      i++;
    } else if (/^(-[fF].|--(raw-)?field=|--input=)/.test(a)) hasFields = true;
    else if (/^(--jq|-q|--template|-t|-H|--header|--hostname|--preview|-p|--cache)$/.test(a)) i++;
    else if (!a.startsWith("-") && path === null) path = a;
  }
  method ??= hasFields ? "POST" : "GET";
  // gh fills {owner}/{repo} in from the checkout, which is this repository.
  const p = (path ?? "")
    .replace(/^\//, "")
    .replace(/\?.*$/, "")
    .replace("repos/{owner}/{repo}", `repos/${REPO}`)
    // A variable in place of the repository, as in $R/issues/1: judge the rest
    // of the path. Other variables stand for a number.
    .replace(/^(repos\/)?(\$\{?\w+\}?(\/|$))+/, `repos/${REPO}/`)
    .replace(/\$\{?\w+\}?/g, "0");

  if (method === "GET") {
    if (p === "graphql") return { decision: "ask", reason: "GraphQL calls can write; check it." };
    return { decision: "allow", reason: "" };
  }

  const prefix = `repos/${REPO}/`;
  const rel = p === `repos/${REPO}` ? "" : p.startsWith(prefix) ? p.slice(prefix.length) : null;
  if (rel === null) {
    return { decision: "ask", reason: `GitHub write outside ${REPO}: ${method} ${p}` };
  }
  if (FORBIDDEN_PATH.test(rel) || rel === "") {
    return {
      decision: "deny",
      reason: `${method} ${rel || "(repository settings)"} is not allowed from a session.`,
    };
  }
  if (ALLOWED_WRITES.some(([m, re]) => m === method && re.test(rel))) {
    return { decision: "allow", reason: "" };
  }
  // Title and text of a pull request, but not its base or state.
  const sensitive = args.some((a) => /(base|state)=|^--input/.test(a));
  if (method === "PATCH" && /^pulls\/\d+$/.test(rel) && !sensitive) {
    return { decision: "allow", reason: "" };
  }
  return { decision: "ask", reason: `GitHub write needs the owner: ${method} ${rel}` };
}

/**
 * Decides on a whole command line: the strictest verdict of its parts wins.
 * @param {string} line
 * @returns {Verdict}
 */
export function decide(line) {
  /** @type {Verdict} */
  let worst = { decision: "allow", reason: "" };
  const rank = { allow: 0, ask: 1, deny: 2 };

  for (const words of splitCommands(line)) {
    /** @type {Verdict | null} */
    let verdict = null;
    const git = argsOf(words, "git");
    const gh = argsOf(words, "gh");
    const pnpm = argsOf(words, "pnpm");
    if (git) verdict = checkGit(git);
    else if (gh) verdict = checkGh(gh);
    else if (
      pnpm &&
      /^(i|install)$/.test(pnpm[0] ?? "") &&
      pnpm.slice(1).some((a) => /^[@a-zA-Z]/.test(a))
    )
      verdict = { decision: "ask", reason: "Installing a named package adds a dependency." };
    else if (
      words.some((w) => /^(eval|bash|sh|zsh|xargs)$/.test(w)) &&
      /\b(git\s+push|gh\s+api)\b/.test(line)
    ) {
      verdict = { decision: "ask", reason: "Indirect git push / gh api call; check it." };
    }
    if (verdict && rank[verdict.decision] > rank[worst.decision]) worst = verdict;
  }
  return worst;
}

if (isMain(import.meta.url, argv[1])) {
  /** @type {{ tool_input?: { command?: string } }} */
  const input = JSON.parse(readFileSync(0, "utf8") || "{}");
  const command = input.tool_input?.command ?? "";
  const verdict = decide(command);
  if (verdict.decision !== "allow") {
    stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: verdict.decision,
          permissionDecisionReason: verdict.reason,
        },
      }),
    );
  }
}
