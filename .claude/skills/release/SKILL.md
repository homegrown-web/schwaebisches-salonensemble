---
name: release
description: Promote what is on dev to production by opening a pull request dev → main. Use after I have accepted the changes on the protected dev site.
disable-model-invocation: true
allowed-tools: Bash(git fetch *) Bash(git log *) Bash(git diff *) Bash(gh pr *) Bash(gh api *) Read
---
1. `git fetch origin`. List what `main` does not have yet:
   `git log --oneline origin/main..origin/dev`.
2. Check the commit status `dev-verified` on the head of `dev`:
   `gh api repos/{owner}/{repo}/commits/$(git rev-parse origin/dev)/status`.
   Stop if it is not `success` and tell me which check failed.
3. Group the changes for me: features, fixes, content, dependencies.
   Ask me to confirm that I accepted them on the dev site.
4. After my confirmation, open the PR:
   `gh pr create --base main --head dev --title "Release YYYY-MM-DD" --body "<grouped list>"`.
   It must be merged with a merge commit (not squash).
5. Tell me the PR URL. Required checks: `ci-ok`, `dev-verified`. Production
   deploys automatically after the merge.
