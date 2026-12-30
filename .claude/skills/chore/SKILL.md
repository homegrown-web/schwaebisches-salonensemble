---
name: chore
description: Path for a change without visible behaviour for visitors — config, dependencies, CI, docs, Renovate, agent prompts (ADR 0010). No issue for non-guardrail files, no tester; the fresh reviewer still runs. Only when the user explicitly asks for /chore.
allowed-tools: Read Grep Glob Edit Write Agent Task Bash(pnpm *) Bash(git *) Bash(gh api *)
---
Use this path only if visitors would see no difference: no rendered page,
Worker route, content schema or `packages/core` API changes. If one does, stop and
say which path fits (`/small` or `/feature`).

1. **Record.** Guardrail files (`.claude/**`, `.github/**`,
   `scripts/guard-command.mjs`, `scripts/check-test-lock.mjs` and the modules
   they import, `site/tests/a11y-exceptions.ts`) need a short issue as my
   written go-ahead: What, Why, Done when, about ten lines, label `chore`
   if it exists. Show it to me before creating it. Other files need no issue.
2. **Change** on the work branch. Put What, Why and Done when in the commit
   message body; the reviewer reads them from the branch.
3. **Tests:** none, unless the change can fail for a reason the file itself
   does not state (ADR 0010, rule 2: a second source such as `.nvmrc`, or a
   failure that would stay silent). Never re-implement a tool's semantics in
   a test; the proof is the real run.
4. **Checks:** `pnpm verify` green.
5. **Review:** start the `reviewer` agent with the branch name only (plus
   the issue number for a guardrail chore). Fix BLOCKING findings and re-run
   until `BLOCKING: 0`; stop and ask me after three rounds. NITs as in
   `/small`.
6. **Ship:** follow `.claude/skills/ship/SKILL.md`; the PR is my gate. The PR
   body has What, Why, Done when, and for CI or deploy changes the run on
   `dev` that will prove it after the merge.

End with the PR URL and one line on what changed.
