# Schwäbisches Salonensemble — website and shared core for small websites

Static Astro 7 site on Cloudflare Workers, replacing WordPress.com. A shared
core (`packages/core`) will later serve other, visually unrelated small
sites: artists, local businesses (ADR 0004).
Plan (German): `docs/plan.md`. Facts (stack, design tokens, redirects,
branches): `docs/reference.md` — read the relevant section before working on
that area. Decisions: `docs/adr/`.

## Language and naming (ADR 0005)

Code, identifiers, comments, commits, developer docs, repo and package names:
English. Visitor-facing text and URLs: in the page's locale. German is the
default locale at `/`; other locales live under `/<locale>/` (e.g. `/en/`).
Never hard-code visitor text in components: it comes from content or the
site's UI strings.

## Workflow (every change)

Shortcuts: `/feature` runs steps 1–7 in one go and stops only at my
decisions (issue, design hand-off, plan, push/PR). `/small` is the short
path for small changes: one combined issue-and-plan, one approval, then
tests, review and PR. `/feature auto <idea>` is the autopilot: it writes
issue and plan itself and stops only for decisions that are mine (design,
dependency, content, disputed test); the PR is my gate. The steps below
stay the rules for all three.

Permissions: routine commands run without asking. `.claude/hooks/guard-bash.sh`
(logic in `scripts/guard-command.mjs`) refuses pushes to `dev`/`main`, force
pushes, merges and GitHub writes to repo settings, and asks for anything
unusual. GitHub rulesets enforce the same on the server.

1. `/po` → GitHub issue with acceptance criteria. No code before they exist.
   Claude Design is optional: only new pages, new sections, new components
   or layout changes get the label `needs-design`. Small adjustments (text,
   images, spacing or colour within existing tokens, a variant of an existing
   component) skip step 2. I can always override either way.
2. Design (only `needs-design`): I design in Claude Design, starting from the
   synced design system, and export "Hand off to Claude Code". `/handoff`
   files the bundle under `design/<site>/<issue>-<slug>/` and links it.
   For small adjustments a screenshot or sketch in the issue is enough.
3. `/architect` → plan with test seams, in plan mode, in this session. ADR
   only for a real trade-off. I approve the plan.
4. `tester` agent → failing tests. Brief it with the issue number and the
   plan's list of seams only. Afterwards test files are locked.
5. Implement here in small commits until `pnpm verify` is green.
6. `reviewer` agent → brief it with the issue number and branch name ONLY.
   Never pass your own summary or reasoning: the review must start fresh.
   Resolve every BLOCKING finding.
7. `/ship` → PR into `dev`. After merge the protected dev site deploys.
8. `/release` → PR `dev` → `main` after I accepted the dev site.

Design system: the repo is the source of truth (tokens + components). After a
merged change to tokens or shared components, remind me to run `/design-sync`
so Claude Design starts from the real system. Never copy HTML/CSS from a
handoff bundle; map it to existing tokens and components.

## Hard rules

- Never push to `dev` or `main`, never deploy, never publish. Only CI does.
- Never delete, skip or weaken a test or assertion to get green. If a test
  looks wrong, use `/flag-test` and stop.
- Tests only for new and changed code, at public seams (exported functions,
  HTTP routes, rendered HTML). Inject side effects (mail, R2, clock).
- Snapshots only for generated Sveltia config. `TZ=Europe/Berlin`.
- Separate `refactor:` commits from `feat:`/`fix:` commits.
- Core vs site: shared logic goes to `packages/core`; design, CSS, content
  and copy never do. No fonts, logos or photos in the core (MIT package).
- No secrets in the repo or its history: it starts private and becomes public
  before phase 3. CI runs gitleaks over the full history.
- No new dependency without asking. Allowed licences are listed in
  `scripts/check-licenses.mjs`; CI fails on anything else.
<!-- REUSE-IgnoreStart -->
- Every file must be REUSE-compliant (`reuse lint`). New source files in
  `packages/core` start with
  `// SPDX-FileCopyrightText: 2026 Matthias Werner` and
  `// SPDX-License-Identifier: MIT`. Content, photos, audio and design are
  `LicenseRef-AllRightsReserved` via `REUSE.toml`, never MIT.
<!-- REUSE-IgnoreEnd -->
- Editorial content belongs to the authors (artists, owners), not to
  development (ADR 0006). Never write, rewrite or "improve" texts in
  `src/content/**`. Exceptions: copying texts verbatim from the binding
  design (they stay `draft: true` until an author confirms), and
  fixtures or placeholders marked `[PLACEHOLDER]` that fail the build in
  production. UI microcopy (buttons, form messages) you may draft; I or the
  author approve it.
- When clarity and aesthetics conflict, ask.

## Tools

- Work branch: the one the session prescribes (cloud sessions: `claude/…`),
  otherwise `feat/<issue>-<slug>` or `fix/<issue>-<slug>`.

## Commands

- `pnpm verify` — lint, typecheck, `astro check`, unit tests (Stop hook runs it)
- `pnpm test:e2e` — Playwright against `astro preview`
- `pnpm test:a11y` — axe (WCAG 2.2 AA rules) on every built page, in every locale
- `pnpm test:mutation` — Stryker on changed core files

## Names

GitHub organisation: `homegrown-web` (ADR 0005). The core is consumed as a git
dependency (`github:homegrown-web/core#semver:^1.0.0`), not from npm.
