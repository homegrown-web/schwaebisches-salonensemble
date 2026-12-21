---
name: ship
description: Finish a feature branch and open a pull request into dev. Use after implementation is green and the reviewer reports no BLOCKING findings. Only when the user explicitly asks for /ship.
allowed-tools: Bash(git *) Bash(gh api *) Bash(pnpm verify) Bash(pnpm test *) Bash(pnpm changeset *) Read
---
1. Check the branch: it must not be `dev` or `main`. Stop if it is.
2. Run `pnpm verify` and `pnpm test:e2e` (from `/design-build`: only the e2e
   specs the change adds or touches). Stop on any failure.
3. Confirm the latest `reviewer` result had `BLOCKING: 0`. If not, stop.
4. If `packages/core` has public API or behaviour changes, describe them for
   users of the package in the PR body (from phase 5, when Changesets is
   set up: `pnpm changeset`).
5. Remove the test lock: `rm -f .claude/state/tests-locked`, and any
   leftover approval token: `node scripts/test-change-approval.mjs release`.
6. Push the branch. The guard hook lets pushes to work branches through
   without asking, so the confirmation is the calling skill's gate (GATE 4
   in `/feature`; none in `/small`, `/design-build` and autopilot, where the
   PR is the gate).
   Write the PR body to `/tmp/pr.md`
   from `.github/pull_request_template.md`: link the issue (`Closes #n`), tick
   the acceptance criteria covered, list anything not covered, and add a
   section "Open NITs" with the reviewer's NITs you did not fix. For a chore
   without an issue (ADR 0010), replace `Closes` and the criteria with What,
   Why and Done when. Then open it:
   `gh api --method POST repos/{owner}/{repo}/pulls -f base=dev -f head=<branch> -f title='<conventional title>' -F body=@/tmp/pr.md --jq .html_url`
7. Tell me the PR URL and what CI will check.
