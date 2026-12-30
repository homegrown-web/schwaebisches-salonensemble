# Schwäbisches Salonensemble — website

The new website of the Schwäbisches Salonensemble, a salon orchestra from
Stuttgart. It replaces the current WordPress.com site with a static
[Astro](https://astro.build) site on Cloudflare Workers: fast, without
cookies, without a database. Texts come from the ensemble and go in
verbatim through a pull request, so content changes take the same checked
path as code. The site has no CMS (ADR 0008).

Other small websites (artists, local businesses) will be generated from a
template taken from this repository (ADR 0004, ADR 0012). `packages/core` is a
leftover of an earlier plan and goes when this site joins the template.

**Status:** phase 2 of [the plan](docs/plan.md) — building the home page from
the binding design. Not deployed yet; deployments start in phase 3.

## Quick start

Requirements: Node from [`.nvmrc`](.nvmrc) and pnpm in the version pinned
under `packageManager` in [`package.json`](package.json) (for example via
Corepack).

```sh
pnpm install
pnpm --filter site dev        # dev server at http://localhost:4321
pnpm build && pnpm preview    # the built site, as it will be served
```

## Commands

| Command | What it does |
|---|---|
| `pnpm verify` | lint, typecheck, `astro check`, unit tests — run before every commit |
| `pnpm test:worker` | Worker contract tests in the real workerd runtime |
| `pnpm test:e2e` | Playwright against the built site (builds it first when run locally) |
| `pnpm test:a11y` | axe (WCAG 2.2 AA rules) on every built page |
| `pnpm test:mutation` | Stryker on changed files in `packages/core` |
| `pnpm check:budgets` | build budgets: client JS ≤ 30 KiB in total, images ≤ 5 MiB, no WAV or video files |

Locally Playwright uses Chromium; set `PW_WEBKIT=1` to add WebKit as CI does.

## Repository layout

```
site/            the Salonensemble site: pages, components, styles, content, Worker
packages/core/   one shared type; to be removed (ADR 0012)
design/          design exports and handoff bundles — reference, never imported by code
docs/            plan (German), reference facts, ADRs, setup steps, glossary
scripts/         CI helpers (licences, budgets) and the Claude Code command guard
.claude/         Claude Code agents, skills, hooks and rules
.github/         CI workflows, Renovate, PR template
```

## How changes are made

`dev` is the default branch and feeds the protected dev site; `main` is
production and only receives merges from `dev` (ADR 0001). The kind of
change picks the path (ADR 0010): `/feature` for new behaviour (issue,
failing tests first; `/feature-guided` if the plan needs approval first), `/small` for a small change or fix (one short issue),
`/design-build` for a finished design (ADR 0011), `/chore` for changes
visitors do not see (no issue). Every path gets a
review and a pull request into `dev` that must pass the `ci-ok` check.
Most of this runs with Claude Code; the rules are in [CLAUDE.md](CLAUDE.md)
and the steps in `.claude/skills/`.

## Documentation

- [docs/reference.md](docs/reference.md) — facts: stack, tokens, i18n,
  accessibility, redirects, CI conventions
- [docs/adr/](docs/adr/) — architecture decisions and their reasons
- [docs/plan.md](docs/plan.md) — plan, phases and open points (German)
- [docs/einrichtung.md](docs/einrichtung.md) — one-time manual setup of
  GitHub and Cloudflare (German)
- [docs/GLOSSARY.md](docs/GLOSSARY.md) — agreed terms
- [SECURITY.md](SECURITY.md) — how to report a vulnerability

## Licence

Code is MIT ([LICENSE](LICENSE)). Texts, photos, audio and design belong to
the ensemble and are not covered by the MIT licence; fonts are OFL-1.1.
[`REUSE.toml`](REUSE.toml) holds the licence of every file, and CI checks it
with `reuse lint`.
