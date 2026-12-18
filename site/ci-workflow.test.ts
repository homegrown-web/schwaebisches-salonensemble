// Job conditions of .github/workflows/ci.yml (#112). A small evaluator for
// GitHub expressions runs each job's `if` against given job results and
// contexts. It models the documented rule that a job-level `if` without a
// status function gets an implicit `success()`, which is false once any job
// earlier in the `needs` chain did not succeed (skipped included).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

type Job = { needs?: string | string[]; if?: string | boolean };
type Result = "success" | "failure" | "cancelled" | "skipped";

const workflow = parse(
  readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8"),
) as { jobs: Record<string, Job> };
const jobs = workflow.jobs;

const needsOf = (name: string): string[] => {
  const needs = jobs[name]?.needs ?? [];
  return Array.isArray(needs) ? needs : [needs];
};

const ancestorsOf = (name: string): Set<string> => {
  const seen = new Set<string>();
  const visit = (job: string) => {
    for (const need of needsOf(job)) {
      if (!seen.has(need)) {
        seen.add(need);
        visit(need);
      }
    }
  };
  visit(name);
  return seen;
};

const ifOf = (name: string): string | undefined => {
  const raw = jobs[name]?.if;
  if (raw === undefined) return undefined;
  const text = String(raw).trim();
  const wrapped = /^\$\{\{([\s\S]*)\}\}$/.exec(text);
  return (wrapped?.[1] ?? text).trim();
};

const STATUS_FUNCTION = /\b(success|failure|cancelled|always)\s*\(/;
const hasStatusFunction = (name: string) => STATUS_FUNCTION.test(ifOf(name) ?? "");

// --- GitHub expression evaluator (the subset ci.yml uses) -------------------

type Value = string | number | boolean | null | Record<string, unknown>;

type Context = {
  github: { event_name: string; ref: string; base_ref?: string };
  vars: Record<string, string>;
  needs: Record<string, { result: Result; outputs: Record<string, string> }>;
  cancelled: boolean;
  ancestorResults: Result[];
};

const tokenize = (source: string): string[] => {
  const tokens: string[] = [];
  const pattern = /\s*('(?:[^']|'')*'|&&|\|\||==|!=|!|\(|\)|,|[A-Za-z_][\w.-]*|\d+(?:\.\d+)?)/y;
  let index = 0;
  while (index < source.length) {
    if (/^\s*$/.test(source.slice(index))) break;
    pattern.lastIndex = index;
    const match = pattern.exec(source);
    if (!match?.[1]) throw new Error(`Cannot tokenize: ${source.slice(index)}`);
    tokens.push(match[1]);
    index = pattern.lastIndex;
  }
  return tokens;
};

const truthy = (value: Value) =>
  value !== null && value !== false && value !== 0 && value !== "" && !Number.isNaN(value);

const equals = (a: Value, b: Value) =>
  typeof a === "string" && typeof b === "string" ? a.toLowerCase() === b.toLowerCase() : a === b;

const evaluate = (source: string, context: Context): Value => {
  const tokens = tokenize(source);
  let position = 0;
  const peek = () => tokens[position];
  const take = (expected?: string) => {
    const token = tokens[position++];
    if (token === undefined || (expected !== undefined && token !== expected)) {
      throw new Error(`Expected ${expected ?? "a token"} in: ${source}`);
    }
    return token;
  };

  const callFunction = (name: string): Value => {
    switch (name.toLowerCase()) {
      case "always":
        return true;
      case "cancelled":
        return context.cancelled;
      case "success":
        return !context.cancelled && context.ancestorResults.every((r) => r === "success");
      case "failure":
        return context.ancestorResults.some((r) => r === "failure");
      default:
        throw new Error(`Unsupported function ${name}()`);
    }
  };

  const lookup = (path: string): Value => {
    let current: unknown = context;
    for (const key of path.split(".")) {
      if (current === null || typeof current !== "object") return null;
      current = (current as Record<string, unknown>)[key];
    }
    return (current ?? null) as Value;
  };

  const primary = (): Value => {
    const token = take();
    if (token === "(") {
      const value = or();
      take(")");
      return value;
    }
    if (token.startsWith("'")) return token.slice(1, -1).replaceAll("''", "'");
    if (/^\d/.test(token)) return Number(token);
    if (token === "true") return true;
    if (token === "false") return false;
    if (token === "null") return null;
    if (peek() === "(") {
      take("(");
      take(")");
      return callFunction(token);
    }
    return lookup(token);
  };
  const not = (): Value => {
    if (peek() === "!") {
      take("!");
      return !truthy(not());
    }
    return primary();
  };
  const comparison = (): Value => {
    let left = not();
    while (peek() === "==" || peek() === "!=") {
      const operator = take();
      const right = not();
      left = operator === "==" ? equals(left, right) : !equals(left, right);
    }
    return left;
  };
  const and = (): Value => {
    let left = comparison();
    while (peek() === "&&") {
      take("&&");
      const right = comparison();
      left = truthy(left) ? right : left;
    }
    return left;
  };
  function or(): Value {
    let left = and();
    while (peek() === "||") {
      take("||");
      const right = and();
      left = truthy(left) ? left : right;
    }
    return left;
  }

  const value = or();
  if (position !== tokens.length) throw new Error(`Unexpected ${peek()} in: ${source}`);
  return value;
};

// --- Running the job graph ----------------------------------------------------

type Scenario = {
  event: "push" | "workflow_dispatch" | "pull_request";
  ref: string;
  baseRef?: string;
  deploysEnabled?: string;
  cancelled?: boolean;
  outputs?: Record<string, string>;
};

const contextFor = (
  name: string,
  scenario: Scenario,
  results: Record<string, Result>,
): Context => ({
  github: { event_name: scenario.event, ref: scenario.ref, base_ref: scenario.baseRef },
  vars: scenario.deploysEnabled === undefined ? {} : { DEPLOYS_ENABLED: scenario.deploysEnabled },
  needs: Object.fromEntries(
    needsOf(name).map((need) => [
      need,
      { result: results[need] ?? "skipped", outputs: { ...scenario.outputs } },
    ]),
  ),
  cancelled: scenario.cancelled ?? false,
  ancestorResults: [...ancestorsOf(name)].map((job) => results[job] ?? "skipped"),
});

/** Whether the job starts, with GitHub's implicit success() where no status function is given. */
const runs = (name: string, scenario: Scenario, results: Record<string, Result>): boolean => {
  const condition = ifOf(name);
  const context = contextFor(name, scenario, results);
  const full =
    condition === undefined
      ? "success()"
      : hasStatusFunction(name)
        ? condition
        : `success() && (${condition})`;
  return truthy(evaluate(full, context));
};

/** The explicit part of the job's condition, without the implicit success(). */
const explicitlyWanted = (name: string, scenario: Scenario, results: Record<string, Result>) => {
  const condition = ifOf(name);
  return (
    condition === undefined || truthy(evaluate(condition, contextFor(name, scenario, results)))
  );
};

const order = (): string[] => {
  const sorted: string[] = [];
  const visit = (job: string) => {
    if (sorted.includes(job)) return;
    needsOf(job).forEach(visit);
    sorted.push(job);
  };
  Object.keys(jobs).forEach(visit);
  return sorted;
};

/** Runs the whole graph; every job that starts succeeds unless `forced` says otherwise. */
const simulate = (scenario: Scenario, forced: Record<string, Result> = {}) => {
  const results: Record<string, Result> = {};
  for (const job of order()) {
    results[job] = runs(job, scenario, results) ? (forced[job] ?? "success") : "skipped";
  }
  return results;
};

const devPush: Scenario = { event: "push", ref: "refs/heads/dev", deploysEnabled: "true" };
const devDispatch: Scenario = { ...devPush, event: "workflow_dispatch" };

// -----------------------------------------------------------------------------

describe("ci.yml job conditions (#112)", () => {
  it.each([
    ["push", devPush],
    ["manual run", devDispatch],
  ])(
    "deploy-dev runs on a %s to dev when ci-ok succeeds and other jobs were skipped (AC1)",
    (_label, scenario) => {
      const results = simulate(scenario);
      expect(results["ci-ok"]).toBe("success");
      expect([...ancestorsOf("deploy-dev")].some((job) => results[job] === "skipped")).toBe(true);
      expect(results["deploy-dev"]).toBe("success");
    },
  );

  it.each(["failure", "cancelled"] as const)(
    "deploy-dev does not run on dev when ci-ok ends with %s (AC2)",
    (result) => {
      expect(simulate(devPush, { "ci-ok": result })["deploy-dev"]).toBe("skipped");
    },
  );

  it("deploy-dev does not run on dev when the run was cancelled (AC2)", () => {
    const results = simulate(devPush);
    expect(runs("deploy-dev", { ...devPush, cancelled: true }, results)).toBe(false);
  });

  it.each<[string, Scenario]>([
    ["a pull request into dev", { ...devPush, event: "pull_request", baseRef: "dev" }],
    ["deploys disabled", { ...devPush, deploysEnabled: "false" }],
    ["DEPLOYS_ENABLED unset", { ...devPush, deploysEnabled: undefined }],
    ["a ref other than dev", { ...devPush, ref: "refs/heads/main" }],
    ["a manual run on another branch", { ...devDispatch, ref: "refs/heads/feat/x" }],
  ])("deploy-dev does not run for %s although ci-ok succeeds (AC3)", (_label, scenario) => {
    const results = simulate(scenario);
    expect(results["ci-ok"]).toBe("success");
    expect(results["deploy-dev"]).toBe("skipped");
  });

  it("verify-dev runs after deploy-dev succeeded (AC4)", () => {
    const results = simulate(devPush);
    expect(results["deploy-dev"]).toBe("success");
    expect(results["verify-dev"]).toBe("success");
  });

  it.each<[string, Scenario, Record<string, Result>]>([
    ["skipped", { ...devPush, deploysEnabled: "false" }, {}],
    ["failed", devPush, { "deploy-dev": "failure" }],
  ])("verify-dev does not run when deploy-dev %s (AC4)", (_label, scenario, forced) => {
    expect(simulate(scenario, forced)["verify-dev"]).toBe("skipped");
  });

  it("verify-dev does not run when the run was cancelled (AC4)", () => {
    const results = { ...simulate(devPush), "deploy-dev": "success" as const };
    expect(runs("verify-dev", { ...devPush, cancelled: true }, results)).toBe(false);
  });

  it("no job relies on the implicit success() when an earlier job is skipped by design (AC5)", () => {
    // A job relies on the implicit success() if, in some run, a job earlier in
    // its chain is skipped while the job's own condition still asks it to run.
    const flags = ["true", "false"];
    const outputNames = ["core", "site", "workflows"];
    const offenders = new Set<string>();
    for (const event of ["push", "workflow_dispatch", "pull_request"] as const) {
      for (const ref of ["refs/heads/dev", "refs/heads/main", "refs/heads/feat/x"]) {
        for (const baseRef of ["dev", "main"]) {
          for (const deploysEnabled of flags) {
            for (let mask = 0; mask < 2 ** outputNames.length; mask++) {
              const outputs = Object.fromEntries(
                outputNames.map((n, i) => [n, flags[(mask >> i) & 1] ?? "false"]),
              );
              const scenario: Scenario = {
                event,
                ref,
                baseRef: event === "pull_request" ? baseRef : undefined,
                deploysEnabled,
                outputs,
              };
              const results = simulate(scenario);
              for (const job of Object.keys(jobs)) {
                const skippedBefore = [...ancestorsOf(job)].some((a) => results[a] === "skipped");
                if (
                  skippedBefore &&
                  !hasStatusFunction(job) &&
                  explicitlyWanted(job, scenario, results)
                ) {
                  offenders.add(job);
                }
              }
            }
          }
        }
      }
    }
    expect([...offenders]).toEqual([]);
  });
});
