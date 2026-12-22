#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT
//
// Decides whether a shell command from a Claude Code session may run without
// asking. Used by the PreToolUse hook .claude/hooks/guard-bash.sh, so that
// /feature runs need no permission clicks for routine work
// while pushes to dev/main, merges and writes to repository settings stay
// impossible or need a human. GitHub rulesets enforce the same on the server;
// this is the client-side layer.
//
// CLI: reads the hook JSON on stdin, prints a hook decision on stdout.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { argv, cwd, stdout } from "node:process";
import { isMain } from "./is-main.mjs";

/** The only repository Claude may write to through the GitHub API. */
export const REPO = "homegrown-web/schwaebisches-salonensemble";

/** Branches that only CI and the owner may change. */
const PROTECTED = new Set(["dev", "main"]);

/** Branch prefixes Claude may push to without asking. */
const WORK_BRANCH = /^(feat|fix|chore|docs|refactor|test|ci|claude)\/[A-Za-z0-9._\/-]+$/;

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

/** Fields of a pull request Claude may change without asking (not base or state). */
const PULL_TEXT_FIELD = /^(title|body)=/;

/** Flags that keep `pnpm install` to what the lockfile already names. */
const LOCKED_INSTALL = /^--(frozen-lockfile|offline|prefer-offline)$/;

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
 * Output redirections (`2>&1`, `> file`) are dropped: they are not arguments.
 * @param {string} line
 * @returns {string[][]}
 */
export function splitCommands(line) {
  return parseCommands(line).map((c) => c.words);
}

/**
 * Like {@link splitCommands}, and marks commands cut off by an unquoted "(":
 * bash passes the words after the matching ")" to them, but they are not in
 * `words` here.
 * @param {string} line
 * @returns {Array<{ words: string[], cut: boolean }>}
 */
function parseCommands(line) {
  /** @type {Array<{ words: string[], cut: boolean }>} */
  const commands = [];
  /** @type {string[]} */
  let words = [];
  let word = "";
  let inWord = false;
  /** The next word is the target of a redirection. */
  let isTarget = false;
  /** @type {string | null} */
  let quote = null;

  const endWord = () => {
    if (inWord && !isTarget) words.push(word);
    if (inWord) isTarget = false;
    word = "";
    inWord = false;
  };
  const endCommand = (cut = false) => {
    endWord();
    isTarget = false;
    if (words.length > 0) commands.push({ words, cut });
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
    } else if (c === "&" && line[i + 1] === ">") {
      endWord(); // &> redirects both streams; the > comes next
    } else if (c === ">") {
      if (/^\d+$/.test(word)) {
        word = ""; // file descriptor, as in 2>
        inWord = false;
      }
      endWord();
      while (/[>&|]/.test(line[i + 1] ?? "")) i++;
      isTarget = true;
    } else if (c === " " || c === "\t") {
      endWord();
    } else if (c === "\n" || c === ";" || c === "|" || c === "&" || c === "(" || c === ")") {
      endCommand(c === "(");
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

/** @param {string} ref */
function branchOf(ref) {
  return ref.replace(/^\+/, "").replace(/^refs\/heads\//, "");
}

/**
 * @param {string[]} args words after `git`
 * @param {string | null} currentBranch
 * @returns {Verdict | null} null when this is not a push
 */
function checkGit(args, currentBranch) {
  // Skip global options such as -C <dir> or -c key=value.
  let i = 0;
  while (i < args.length && (args[i] ?? "").startsWith("-")) {
    i += args[i] === "-C" || args[i] === "-c" ? 2 : 1;
  }
  const sub = args[i];
  const rest = args.slice(i + 1);

  // `git branch -d` refuses to drop unmerged work by itself; forcing it does not.
  if (
    sub === "branch" &&
    rest.some((a) => /^-[a-zA-Z]*D/.test(a) || /^(-[a-zA-Z]*d[a-zA-Z]*|--delete)$/.test(a)) &&
    rest.some((a) => /^-[a-zA-Z]*[Df]/.test(a) || a === "--force")
  ) {
    return { decision: "ask", reason: "Deleting an unmerged branch needs the owner." };
  }
  if (sub !== "push") return null;

  // Clusters such as -uf and git's abbreviations such as --force-with-l count
  // too; --branches is another name for --all.
  const forceFlags = /^(-[a-zA-Z]*[fd]|--(fo(?!l)|m|al|b|de|pru))/;
  if (rest.some((a) => forceFlags.test(a))) {
    return { decision: "deny", reason: "Force, mirror, delete and --all pushes are not allowed." };
  }
  if (rest.some((a) => a === "--tags" || a === "--follow-tags")) {
    return { decision: "ask", reason: "Pushing tags needs the owner." };
  }

  const positional = rest.filter((a) => !a.startsWith("-"));
  const refspecs = positional.slice(1);
  if (refspecs.length === 0) {
    if (currentBranch && WORK_BRANCH.test(currentBranch)) return { decision: "allow", reason: "" };
    return {
      decision: "ask",
      reason: `Push without a refspec from branch ${currentBranch ?? "(unknown)"}; name the branch explicitly.`,
    };
  }

  for (const spec of refspecs) {
    if (spec.startsWith("+"))
      return { decision: "deny", reason: "Force pushes (+refspec) are not allowed." };
    if (spec.startsWith(":"))
      return { decision: "deny", reason: "Deleting remote branches is not allowed." };
    const [src = "", dst] = spec.split(":");
    const target = branchOf(dst ?? (src === "HEAD" ? (currentBranch ?? "") : src));
    if (PROTECTED.has(target)) {
      return {
        decision: "deny",
        reason: `Only CI and the owner change ${target}. Push a work branch and open a PR.`,
      };
    }
    if (!WORK_BRANCH.test(target)) {
      return {
        decision: "ask",
        reason: `Push to ${target || "(unknown)"}, which is not a work branch (feat/, fix/, …).`,
      };
    }
  }
  return { decision: "allow", reason: "" };
}

/**
 * @param {string[]} args words after `gh`
 * @param {boolean} [otherRepo] `GH_REPO` is set, so `{owner}/{repo}` may be
 *   another repository
 * @returns {Verdict}
 */
function checkGh(args, otherRepo = false) {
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
  /** @type {string[]} */
  const fields = [];
  let unknownOption = false;
  /** @type {string | null} */
  let path = null;
  for (let i = 1; i < args.length; i++) {
    const a = args[i] ?? "";
    if (a === "--method" || a === "-X") method = (args[++i] ?? "").toUpperCase();
    else if (a.startsWith("--method=")) method = a.slice(9).toUpperCase();
    else if (/^-X[A-Za-z]+$/.test(a)) method = a.slice(2).toUpperCase();
    else if (/^(-f|-F|--field|--raw-field|--input)$/.test(a)) {
      hasFields = true;
      fields.push(a === "--input" ? "--input" : (args[i + 1] ?? ""));
      i++;
    } else if (/^(-[fF].|--(raw-)?field=)/.test(a)) {
      hasFields = true;
      fields.push(a.replace(/^(-[fF]|--(raw-)?field=)/, ""));
    } else if (a.startsWith("--input=")) {
      hasFields = true;
      fields.push("--input");
    } else if (/^(--jq|-q|--template|-t|-H|--header|--hostname|--preview|-p|--cache)$/.test(a)) i++;
    else if (/^(--(jq|template|header|cache)=|-[qtH].)/.test(a)) continue;
    else if (/^(-i|--include|--paginate|--silent|--slurp|--verbose)$/.test(a)) continue;
    else if (a.startsWith("-")) unknownOption = true;
    else if (path === null) path = a;
  }
  method ??= hasFields ? "POST" : "GET";
  let p = (path ?? "").replace(/^\//, "").replace(/\?.*$/, "");
  // gh fills these in from the checkout's remote, which is this repository.
  if (!otherRepo) p = p.replace(/^repos\/\{owner\}\/\{repo\}(?=\/|$)/, `repos/${REPO}`);

  if (p === "graphql" && /enablePullRequestAutoMerge|mergePullRequest/.test(fields.join(" "))) {
    return { decision: "deny", reason: "Only the owner merges pull requests." };
  }
  if (method === "GET") {
    if (unknownOption) return { decision: "ask", reason: "Unknown gh api option; check it." };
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
  if (
    method === "PATCH" &&
    /^pulls\/\d+$/.test(rel) &&
    hasFields &&
    !unknownOption &&
    !path?.includes("?") &&
    fields.every((f) => PULL_TEXT_FIELD.test(f))
  ) {
    return { decision: "allow", reason: "" };
  }
  return { decision: "ask", reason: `GitHub write needs the owner: ${method} ${rel}` };
}

/**
 * Installing what the lockfile names is routine; anything else can add or
 * change a dependency.
 * @param {string[]} args words after `pnpm`
 * @returns {Verdict | null} null when this is not an install
 */
function checkInstall(args) {
  // Skip global options such as -C <dir> or --filter <package>.
  let i = 0;
  while ((args[i] ?? "").startsWith("-")) {
    i += /^(-C|--dir|-F|--filter)$/.test(args[i] ?? "") ? 2 : 1;
  }
  if (args[i] !== "install" && args[i] !== "i") return null;
  const rest = args.slice(i + 1);
  if (rest.includes("--frozen-lockfile") && rest.every((a) => LOCKED_INSTALL.test(a))) {
    return { decision: "allow", reason: "" };
  }
  return { decision: "ask", reason: "This install can change dependencies; the owner decides." };
}

/**
 * Decides on a whole command line: the strictest verdict of its parts wins.
 * @param {string} line
 * @param {{ currentBranch?: string | null }} [context]
 * @returns {Verdict}
 */
export function decide(line, context = {}) {
  const currentBranch = context.currentBranch ?? null;
  /** @type {Verdict} */
  let worst = { decision: "allow", reason: "" };
  const rank = { allow: 0, ask: 1, deny: 2 };

  for (const { words, cut } of parseCommands(line)) {
    /** @type {Verdict | null} */
    let verdict = null;
    const git = argsOf(words, "git");
    const gh = argsOf(words, "gh");
    const pnpm = argsOf(words, "pnpm");
    if (git) {
      verdict = checkGit(git, currentBranch);
      if (cut && verdict?.decision === "allow") {
        verdict = { decision: "ask", reason: "Push with a substitution; check it." };
      }
    } else if (gh) verdict = checkGh(gh, /\bGH_REPO\b/.test(line));
    else if (pnpm) verdict = checkInstall(pnpm);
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

/** @param {string} cwd */
function readCurrentBranch(cwd) {
  try {
    return execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

if (isMain(import.meta.url, argv[1])) {
  /** @type {{ tool_input?: { command?: string }, cwd?: string }} */
  const input = JSON.parse(readFileSync(0, "utf8") || "{}");
  const command = input.tool_input?.command ?? "";
  const verdict = decide(command, { currentBranch: readCurrentBranch(input.cwd ?? cwd()) });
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
