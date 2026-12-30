# Schwäbisches Salonensemble — website

Static Astro 7 site on Cloudflare Workers, replacing WordPress.com. Other,
visually unrelated small sites (artists, local businesses, ADR 0004) will be
generated from a template repository taken from this one; there is no shared
core package (ADR 0012).

Read the relevant part before working on an area:
- `docs/reference.md` — facts: stack, tokens, i18n, accessibility, redirects,
  CI conventions, branches
- `docs/adr/` — decisions and why; `docs/plan.md` — plan and phases (German)
- `.claude/rules/testing.md` — how tests are written here (loads with test files)

## Language and naming (ADR 0005)

Code, identifiers, comments, commits, developer docs, repo and package names:
English. Visitor-facing text and URLs: in the page's locale. German is the
default locale at `/`; other locales live under `/<locale>/` (e.g. `/en/`).
Never hard-code visitor text in components: it comes from content or the
site's UI strings.

## Workflow (every change, ADR 0010 and 0011)

I pick the path by the kind of change: `/feature` (new behaviour;
runs through to the PR and stops only for decisions), `/feature-guided`
(complex features: I approve issue and plan first), `/small` (small
behaviour change or fix), `/design-build` (a finished design to code in one PR), `/chore`
(no difference for visitors: config, CI, docs, prompts);
you may propose `/chore`, never downgrade. Each skill holds its steps; the
rules below hold for all paths and for steps run by hand.

- Claude Design only for issues labelled `needs-design` (new page, section,
  component, layout or token); I can override either way. Map designs to
  existing tokens and components; never copy their HTML/CSS.
- `/architect` plans in this session; ADR only for a real trade-off. Run on
  its own it uses plan mode and I approve the plan, as in
  `/feature-guided`; within `/feature` the plan goes on the issue as a
  comment and work continues.
- `tester` agent: brief it with the issue number and the "Seams for the
  tester" only. After its `test(...)` commit, test files are locked.
- `reviewer` agent, on every path: brief it with the issue number (none for
  a non-guardrail chore) and branch name ONLY. Never pass your own summary or reasoning:
  the review must start fresh. Resolve every BLOCKING finding.
- Finished work always goes into a PR into `dev` (`/ship`), and later commits
  are pushed to it; neither needs my confirmation. Only I merge, and my
  merge is the acceptance. `/release` opens the PR `dev` → `main` the same way.
- Bring `dev` in with `git merge origin/dev`. Never amend or rebase pushed
  commits: that needs a force push, which stays blocked. If the branch's PR
  is already merged, start a new branch from `origin/dev`.
- The repo is the source of the design system. Before a `needs-design`
  design starts, remind me to bring the Design System artifact up to date if
  tokens or shared components changed since its commit, by hand
  (`docs/reference.md`, "Refreshing the Design System artifact").

## Hard rules

- Never push to `dev` or `main`, never deploy, never publish. Only CI does.
- Never delete, skip or weaken a test or assertion to get green. If a test
  looks wrong, use `/flag-test` and stop.
- Tests only for new and changed behaviour, at public seams (exported functions,
  HTTP routes, rendered HTML). Inject side effects (mail, R2, clock).
- Snapshots only for generated Sveltia config, where a site has a CMS
  (ADR 0008). `TZ=Europe/Berlin`.
- Separate `refactor:` commits from `feat:`/`fix:` commits.
- Template vs site (ADR 0012): new site code goes into `site/`;
  `packages/core` gets nothing new. Keep behaviour separate from design, CSS,
  content and copy, so that a helper can move to the template
  (`homegrown-web/site-template`, public, MIT) once a second site needs it.
  Design, fonts, logos, photos and texts never go there.
- No secrets in the repo or its history: it is public. CI runs gitleaks over
  the full history.
- No links to non-public content (private artifacts, drafts, shared
  documents) in the repo, its issues or PRs: name the thing instead.
- No new dependency without asking. Allowed licences are listed in
  `scripts/check-licenses.mjs`; CI fails on anything else.
<!-- REUSE-IgnoreStart -->
- Every file must be REUSE-compliant (`reuse lint`). New source files
  meant for the template (generic helpers, scripts) start with
  `// SPDX-FileCopyrightText: 2026 Matthias Werner` and
  `// SPDX-License-Identifier: MIT`. Content, photos, audio and design are
  `LicenseRef-AllRightsReserved` via `REUSE.toml`, never MIT.
<!-- REUSE-IgnoreEnd -->
- Editorial content belongs to the authors (artists, owners), not to
  development (ADR 0006). Never rewrite or "improve" a text an author has
  confirmed in `src/content/**`; propose a change in the issue or PR
  instead. Allowed, each marked `draft: true` until an author confirms:
  texts copied verbatim from the design handed off for the issue being
  built (`design/<site>/<issue>-<slug>/`), and new texts you propose while
  building. Also allowed: fixtures or placeholders marked `[PLACEHOLDER]`
  that fail the build in production. UI microcopy (buttons, form messages)
  you may draft; I or the author approve it.
- When clarity and aesthetics conflict, ask.

## Tools

- GitHub only through `gh api` (REST): `gh issue …` and `gh pr …` use
  GraphQL, which Claude Code cloud sessions block. Write long bodies to a
  file and pass `-F body=@<file>`.
- Commits and PRs: keep the `Co-Authored-By` trailer; no `Claude-Session`
  link and no session URL in commit messages or PR bodies.
- Work branch: the one the session prescribes (cloud sessions: `claude/…`),
  otherwise `feat/<issue>-<slug>` or `fix/<issue>-<slug>`.
- Permissions: routine commands run without asking.
  `.claude/hooks/guard-bash.sh` (logic in `scripts/guard-command.mjs`)
  refuses force pushes, merges and GitHub writes to repo settings; the
  rulesets on GitHub protect `dev` and `main`. Write scripts and long texts
  with the Write tool, not a here-document: the guard reads their lines as
  commands.

## Commands

- `pnpm verify` — lint, typecheck, `astro check`, unit tests (Stop hook runs it)
- `pnpm test:worker` — Worker contract tests in workerd
- `pnpm test:e2e` — Playwright against `astro preview`
- `pnpm test:a11y` — axe (WCAG 2.2 AA rules) on every built page, in every locale
- `pnpm test:mutation` — Stryker on changed files in `packages/core`

## Names

GitHub organisation: `homegrown-web` (ADR 0005). Site template:
`homegrown-web/site-template`, from phase 5 (ADR 0012).
