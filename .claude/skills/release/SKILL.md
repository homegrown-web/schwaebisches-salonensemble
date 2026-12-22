---
name: release
description: Promote what is on dev to production by opening a pull request dev → main. Only when the user explicitly asks for /release.
allowed-tools: Bash(git fetch *) Bash(git log *) Bash(git diff *) Bash(gh api *) Read
---
1. `git fetch origin`. List what `main` does not have yet:
   `git log --oneline origin/main..origin/dev`.
2. Check the commit status `dev-verified` on the head of `dev`:
   `gh api repos/{owner}/{repo}/commits/$(git rev-parse origin/dev)/status`.
   Stop if it is not `success` and tell me which check failed.
3. Group the changes for me: features, fixes, content, dependencies.
4. Write the grouped list to `/tmp/release.md`, with a line that merging
   accepts these changes as seen on the dev site, and open the PR without
   asking:
   `gh api --method POST repos/{owner}/{repo}/pulls -f base=main -f head=dev -f title='Release YYYY-MM-DD' -F body=@/tmp/release.md --jq .html_url`.
   It must be merged with a merge commit (not squash).
5. Tell me the PR URL. Required checks: `ci-ok`, `dev-verified`. Production
   deploys automatically after the merge.
