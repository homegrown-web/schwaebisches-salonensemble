# Schwäbisches Salonensemble — website

The new website of the Schwäbisches Salonensemble, a salon orchestra from
Stuttgart. It replaces the current WordPress.com site with a static
[Astro](https://astro.build) site on Cloudflare Workers: fast, without
cookies, without a database. Texts are maintained by the ensemble in a
Git-based CMS (Sveltia), so content changes take the same checked path as
code.

The repository also holds `packages/core`, the shared technology for other
small websites (artists, local businesses) that will move to its own
repository once this site is live (ADR 0004).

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
packages/core/   shared technology only (no design, fonts or content)
design/          the binding design export — reference, never imported by code
docs/            plan (German), reference facts, ADRs, setup steps, glossary
scripts/         CI helpers (licences, budgets) and the Claude Code command guard
.claude/         Claude Code agents, skills, hooks and rules
.github/         CI workflows, Renovate, PR template
```

## How changes are made

`dev` is the default branch and feeds the protected dev site; `main` is
production and only receives merges from `dev` (ADR 0001). Every change
starts as a GitHub issue with acceptance criteria, gets failing tests first,
a review, and a pull request into `dev` that must pass the `ci-ok` check.
Most of this runs with Claude Code; the rules are in [CLAUDE.md](CLAUDE.md)
and the steps in `.claude/skills/`. Content edits from the CMS go to `dev`
directly and may only touch content.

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
