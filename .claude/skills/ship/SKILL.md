---
name: ship
description: Finish a feature branch and open a pull request into dev. Use after implementation is green and the reviewer reports no BLOCKING findings.
disable-model-invocation: true
allowed-tools: Bash(git *) Bash(gh pr *) Bash(pnpm verify) Bash(pnpm test *) Bash(pnpm changeset *) Read
---
1. Check the branch: it must not be `dev` or `main`. Stop if it is.
2. Run `pnpm verify` and `pnpm test:e2e`. Stop on any failure.
3. Confirm the latest `reviewer` result had `BLOCKING: 0`. If not, stop.
4. If `packages/core` has public API or behaviour changes, run
   `pnpm changeset` and describe the change for users of the package.
5. Remove the test lock: `rm -f .claude/state/tests-locked`.
6. Push the branch (asks for permission) and open the PR:
   `gh pr create --base dev --fill --body-file .github/pull_request_template.md`
   then edit the body: link the issue (`Closes #n`), tick the acceptance
   criteria covered, list anything not covered.
7. Tell me the PR URL and what CI will check.
