---
name: architect
description: Plan a change in this session, in plan mode — module boundaries, Worker routes, content model — with test seams, and write an ADR when there is a real trade-off. Use after /po and before any implementation. Only when the user explicitly asks for /architect.
allowed-tools: Read Grep Glob Bash(gh api repos/*) Bash(git log *) Bash(git diff *)
---
Work in plan mode, in this session, so the reasoning stays available for the
implementation. Use the strongest model for this step (switch with `/model`
if needed). Read `CLAUDE.md`, the relevant sections of `docs/reference.md`
and the existing ADRs first.

Input: the issue number from /po (`gh api repos/{owner}/{repo}/issues/<n>`, plus `…/issues/<n>/comments`). If the issue links a
design folder (`design/<site>/<n>-<slug>/`), read its `HANDOFF.md` and the
bundle. Refuse to plan a `needs-design` issue that has no handoff yet. Issues
without that label need no design: work from the acceptance criteria and any
screenshot in the issue, and use existing tokens and components only. If the
change turns out to need a new token, component or layout, stop and suggest
the label `needs-design`.

Produce:
1. An implementation plan: ordered steps; for each step the public seam to
   test (exported function, HTTP route, rendered HTML) and the acceptance
   criterion (AC number) it serves. End the plan with a plain list
   "Seams for the tester" — that list is all the tester receives. Seams
   carry the criteria's behaviour; design notes from the issue go to review
   (CI screenshots), not to the tester (`.claude/rules/testing.md`).
2. Only if there is a real trade-off: an ADR in `docs/adr/NNNN-short-title.md`
   (copy `0000-template.md`) after I approve the plan.

With a design: map every screen to existing components and tokens, list new
components, and list each value the bundle uses outside the tokens with a
proposal (use the nearest token, or a new token that needs my approval).

Rules:
- New site code goes into `site/`, nothing new into `packages/core` (ADR 0012).
  Keep generic behaviour in modules of its own, apart from design, CSS and
  content, so that it can move to the site template later. Never mix.
- Deep modules with small interfaces. Inject side effects (mail, R2, clock,
  fetch) as parameters.
- No client JavaScript without a stated need.
- i18n: routes, slugs and UI strings per locale; no text in components.
- Accessibility: name the a11y seams (form error summary, focus handling,
  contrast pairs) so the tester covers them.
- Prefer the platform over new dependencies. A new dependency needs its
  licence (on `scripts/allowed-licenses.json`, ADR 0007), maintenance status,
  size, and why the platform is not enough.
- A change to what `packages/core` exports needs a reason; say so in the plan.
