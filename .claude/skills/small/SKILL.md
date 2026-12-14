---
name: small
description: Short path for a small change (typo, text, image, colour or spacing within the existing tokens, a small bug fix) — one combined issue-and-plan for a single approval, then tests, implementation, review and pull request. Only when the user explicitly asks for /small.
allowed-tools: Read Grep Glob Edit Write Agent Task Bash(pnpm *) Bash(git *) Bash(gh api *)
---
Use this path only if ALL of these hold; otherwise say why and switch to
`/feature`:
- no new page, section, component, layout or token, no design needed
- no new dependency, no change to the public API of `packages/core`
- no new route, no change to the content schema
- about an hour of work, a handful of files

1. Look at the code, then show me ONE draft that combines issue and plan:
   - Problem (two sentences) and Why now (one sentence, as in
     `.claude/skills/po/SKILL.md`; if it is worth little, say so)
   - Acceptance criteria AC1, AC2 … (Given/When/Then), durable as described
     in `.claude/skills/po/SKILL.md` (no wording, draft flags or exact
     measurements)
   - Plan: files to change, and "Seams for the tester"
   GATE: I approve this once. Then create the issue with
   `gh api --method POST repos/{owner}/{repo}/issues …` (label `small`),
   as described in `.claude/skills/po/SKILL.md`.
2. Start the `tester` agent with the issue number and the seams only. A pure
   text or content change that no test can meaningfully cover may skip this
   step; say so in the PR.
3. Implement on the work branch (CLAUDE.md, Tools; `fix/<issue>-<slug>`
   outside cloud sessions) until `pnpm verify` is green.
4. Start the `reviewer` agent with the issue number and branch name only.
   Fix BLOCKING findings and re-run it until `BLOCKING: 0`. Stop and ask me
   after three rounds.
   NIT findings alone never start another round: fix the ones you agree with
   before shipping, without a new review, and list the rest in the PR under
   "Open NITs".
5. Follow `.claude/skills/ship/SKILL.md`. There is no further gate: push and
   PR run without asking, and the PR is my gate.

End with the PR URL and one line on what changed.

Remember: texts in `src/content/**` belong to the authors (CLAUDE.md). A
wording change there is only allowed when I or the author give the exact text.
