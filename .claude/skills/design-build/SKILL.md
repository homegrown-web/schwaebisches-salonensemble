---
name: design-build
description: Short path from a finished Claude Design page to code — one short plan to approve, build, compare screenshots with the design, one review, one pull request that also records the design. Only when the user explicitly asks for /design-build.
allowed-tools: Read Grep Glob Edit Write Agent Task Bash(pnpm *) Bash(git *) Bash(gh api *) Bash(mkdir *)
---
Input: the issue number, plus the design: a Claude Design artifact (its link,
given in the session), an exported bundle, or a folder that `/handoff`
already stored under `design/<site>/<n>-<slug>/`.

Use this path only if ALL of these hold; otherwise say why and switch to
`/feature` (ADR 0011):
- the design is finished: I say so, or it is already stored by `/handoff`
- no decision that needs an ADR, no new dependency, no change to the public
  API of `packages/core`
- one section or a few components, one pull request

1. **Read the design** from the artifact, not from screenshots alone. Render
   every screen and state at the design's own widths, at least 390 and
   1280 px; I call these the reference screenshots. If you cannot open the
   artifact, ask me for the export; never guess.
   If `/handoff` already stored the design, its newest version (`vN/`) is the
   input: `HANDOFF.md`, the screenshots in `reference/` and the design source.
   Those files do not render on their own; do not try to.
2. **Short plan** (about 15 lines), with the issue draft on top if there is
   no issue yet (What, Why, Done when, as in `/small`):
   - files to change, and each screen mapped to existing components and tokens
   - every colour or font outside the tokens, with a proposal: nearest token,
     or a new token that needs my approval
   - new or changed visitor-facing text, and what the design leaves open
     (errors, empty states, no JavaScript)
   - "Seams for the tester": only criteria with behaviour (form fields,
     Worker routes, keyboard, no JavaScript), never layout; or "no tester"
     with the reason
   GATE: I approve this once. If there is no issue yet, create it then. Post
   the seams and my decisions as a comment on the issue.
3. **Tests**, only if the plan names seams: start the `tester` agent with the
   issue number and the seams only.
4. **Record the design** in `design/<site>/<n>-<slug>/`, as its own commit
   `design(<site>): record for #<n>`:
   - `reference/`: the reference screenshots of the final version
   - `HANDOFF.md`, about 10–20 lines, English: Claude Design project and page
     name (never the link), date, screens and widths, my decisions, new
     visitor-facing text copied exactly, open points
   No design files, no tables of measurements, no `v2/` folder: git keeps
   earlier versions. If `/handoff` already stored the design, add only
   decisions made since.
   In both cases, name the folder in a comment on the issue: the reviewer checks
   the design only if the issue names it.
5. **Build** on the work branch until `pnpm verify` is green. Map the design
   to components and tokens; never copy its HTML/CSS.
6. **Compare**: build the site, capture the changed sections in the same
   states and widths as `reference/`, and look at each pair side by side. Fix
   visible differences in layout, hierarchy, text and tokens, then compare
   again. Note every difference you keep on purpose, with the reason, in a
   comment on the issue before the review, and repeat it in the PR. If there
   is no browser here, say so in the PR and compare with the CI screenshots
   before you report done. They show pages in their default state only, so list
   the states you could not compare. If that leads to more than a small CSS
   fix, run the reviewer once more.
7. **Check that the design stood still**: if it came from an artifact, read
   it once more. If it changed since step 1, stop and ask me whether to build
   the newer version.
8. **Review**: start the `reviewer` agent with the issue number and branch
   name only. One round. Only if it reports BLOCKING findings, fix them and
   run it a second time; if any remain after that, stop and ask me. NITs as
   in `/small`.
9. **Pull request**: follow `.claude/skills/ship/SKILL.md`, with one
   difference: run only the e2e specs this change adds or touches, not the
   whole suite; CI runs all of it. There is no further gate, the PR is mine.
   Then wait for `ci-ok` and fix failures on the branch; a locked test that
   looks wrong goes to `/flag-test`.

End with the PR URL, the differences from the design that you kept, and what
I still have to do. Remind me that the feature page on the canvas can be
deleted once the PR is merged.
