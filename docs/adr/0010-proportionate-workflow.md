# 0010 — Proportionate workflow: the kind of change decides the path

- Status: accepted ("core" now means the shared technology in the site
  template, mutation tests are decided in the new phase 5: 0012)
- Date: 2026-12-19
- Refines: 0002 (agent structure)

## Context

ADR 0002 keeps two separations because research shows they help:
independent test design with locked tests (AgentCoder, ImpossibleBench) and
review in a fresh context (Cross-Context Review). It also cites Gloaguen et
al. (2026): unnecessary requirements in agent instructions lower success and
raise cost by over 20 %.

Until now every change, whatever its kind, went through issue with
acceptance criteria → tester → lock → reviewer. On 19 Dec 2026 (issue #122):

- Test code outweighed code: 8,623 lines in `*.test.ts`/`*.spec.ts` plus
  985 lines of test support, against 4,986 lines in `site/src`,
  `site/worker`, `packages/core/src` and `scripts`.
- 52 commits on `dev` carried `Test-Change-Approved`; 22 issues held a test
  dispute. Every existing test file is locked after a PR's `test(...)`
  commit, so touching an older test meant dispute, token, tester and trailer.
- Tests restated configuration: `site/ci-workflow.test.ts` re-implemented
  GitHub's expression evaluator to guard two `if` lines (#112); the proof was
  the first deploy run.
- Reviews of config changes found nothing blocking (#114, #118), yet a
  two-line CI bug was real (#112) and only a real run found it. Line count
  does not measure risk.
- Issues averaged about 2,900 characters, `small` ones about 2,000.

## Decision

The kind of change decides the path, not its size. The owner picks the
path; the agent may propose `/chore` but never downgrades a change on its
own, and switches to `/small` or `/feature` as soon as visitor-facing
behaviour is involved.

| Path | For | Record | Tests | Reviewer |
|---|---|---|---|---|
| `/feature` | new behaviour: page, section, component, Worker route, core API, content schema | issue (po template) | tester + lock | yes |
| `/small` | small behaviour change or fix in pages, Worker or core | short issue: What, Why, Done when | tester + lock, only for criteria with a behavioural seam | yes |
| `/chore` | config, dependencies, CI, docs, Renovate, agent prompts; no behaviour change for visitors | PR body (What, Why, Done when); a short issue only for guardrail files | none, except the cases in rule 2 | yes |

1. **Proof for a chore is the real run:** CI green, and for CI or deploy
   changes the first run on `dev`, named in the PR. No test re-implements a
   tool's semantics (expression evaluators, semver resolvers).
2. **A test earns its place** only if it can fail for a reason the file under
   test does not already state: behaviour, a limit a criterion names,
   agreement with a second source (e.g. `.nvmrc`), or a failure that would
   otherwise stay silent (a secret in config, the Worker running for every
   path). "Tests for new and changed code" means behaviour code, not
   configuration.
3. **Lock scope:** the lock protects the tests the tester wrote for *this*
   change; disputing one still needs `/flag-test`. An *older* test file may
   change in the same PR when the issue names it (refactor, or removal the
   owner decided): lift the local lock with the issue link
   (`node scripts/test-change-approval.mjs approve <issue link>`) and give
   the commit `Test-Change-Approved: <issue link>`. Deleting a test always
   needs the owner's decision, never the agent's.
4. **Short records:** `/small` issues and `/chore` PR bodies stay within
   about ten lines. "Why now", "Seams for the tester" and "Core vs site" are
   sections of `/feature` and `/feature-guided` issues only.
5. **Unchanged:** the hard rules in CLAUDE.md, all blocking CI jobs, the fresh
   reviewer on every path, ADR 0006 (editorial content), ADR 0009 (test
   levels); `mutation` stays non-blocking and core-only until phase 5.
6. **Approvals (added 2026-12-22, owner's decision):** `/feature` runs to the
   pull request without approvals for issue, plan or push, and stops only
   for decisions that are the owner's. Opening a PR and pushing to it never
   needs confirmation, on any path; the owner's merge is the acceptance.
   The price: a wrong plan shows up in the PR, not before. Where that would
   be costly, the owner picks `/feature-guided`: the same path, with the
   issue and the plan approved first. Force pushes stay
   blocked, because rewriting history could hide a change to locked tests.

## Consequences

- Config, dependency and docs changes take one PR with one review.
- The test suite grows with behaviour, not with configuration; tests that
  only restate files are removed (issue #122, owner's decision: all of them,
  listed file by file in the cleanup PR).
- Disputes are left for real disagreements about the current change.
- Risk: a chore that does change behaviour gets no independent tests.
  Mitigation: the owner picks the path, every path keeps the fresh
  reviewer, guardrail files keep an issue, CI stays blocking.
- An issue link unlocks only the files given to `approve` locally, and CI
  refuses it for tests the `test(...)` commit wrote (#125). CI cannot read
  the issue, so whether the files match it stays a review check.
- Review after four weeks: `Test-Change-Approved` commits and disputes,
  test-to-code ratio, defects found on the dev site or after merge.

## Alternatives considered

- **Status quo:** the friction above stays and is copied to every new site
  (ADR 0004).
- **No tester and no lock:** loses the protection ImpossibleBench measured;
  behaviour code is where the defects are.
- **A threshold by lines changed:** #112 was two lines and stopped every
  deploy; size does not measure risk.
- **The agent picks the path:** inconsistent, and agents tend to add process
  rather than remove it; the owner keeps the choice.
- **Reviewer only for guardrail chores:** rejected by the owner; the fresh
  review stays on every path.
