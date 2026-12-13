---
name: release
description: Promote what is on dev to production by opening a pull request dev → main. Use after I have accepted the changes on the protected dev site. Only when the user explicitly asks for /release.
allowed-tools: Bash(git fetch *) Bash(git log *) Bash(git diff *) Bash(gh api *) Read
---
1. `git fetch origin`. List what `main` does not have yet:
   `git log --oneline origin/main..origin/dev`.
2. Check the commit status `dev-verified` on the head of `dev`:
   `gh api repos/{owner}/{repo}/commits/$(git rev-parse origin/dev)/status`.
   Stop if it is not `success` and tell me which check failed.
3. Group the changes for me: features, fixes, content, dependencies.
   Ask me to confirm that I accepted them on the dev site.
4. After my confirmation, write the grouped list to `/tmp/release.md` and
   open the PR:
   `gh api --method POST repos/{owner}/{repo}/pulls -f base=main -f head=dev -f title='Release YYYY-MM-DD' -F body=@/tmp/release.md --jq .html_url`.
   It must be merged with a merge commit (not squash).
   GitHub only through `gh api` (REST): `gh issue …` and `gh pr …` use GraphQL, which Claude Code cloud sessions block.
5. Tell me the PR URL. Required checks: `ci-ok`, `dev-verified`. Production
   deploys automatically after the merge.
