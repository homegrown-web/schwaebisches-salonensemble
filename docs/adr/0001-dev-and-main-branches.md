# 0001 — Two deployed branches: protected `dev` and production `main`

- Status: accepted
- Date: 2026-12-11

## Context

Changes must be seen and accepted before they reach the public site, and
production may only change after all tests pass. Editors change content in
Sveltia CMS; their changes should also be tested before going live.

## Decision

- `dev` is the default branch. Feature branches are squash-merged into `dev`
  through PRs that must pass `ci-ok`.
- Every push to `dev` that passes `ci-ok` deploys the dev Worker
  (`wrangler deploy --env dev`), reachable only through Cloudflare Access
  (named emails, one-time PIN). The deployed site is then tested (Playwright,
  axe, headers); success sets the commit status `dev-verified`.
- `main` only receives merge commits from `dev` via PR. Required checks:
  `ci-ok` and `dev-verified`. A merge deploys production.
- Sveltia CMS writes to `dev`. A content guard blocks the dev deploy if a
  direct push touches anything outside content paths.
- Content-only differences may be promoted automatically
  (`promote-content.yml`, off until phase 2).
- No per-PR preview deployments; the dev site is the acceptance environment.

## Consequences

- Production never runs untested code or content.
- One extra step per release (`/release`), a few minutes of latency for CMS
  edits once auto-promotion is on.
- `main` accumulates merge commits that `dev` lacks; harmless because `main`
  never receives anything except `dev`. Do not require "up to date" on `main`.
- Hotfixes also go through `dev`.

## Alternatives considered

- Trunk-based with per-PR previews: no shared acceptance environment, CMS
  edits go live untested.
- CMS writing to `main`: needs back-merges and lets untested content into
  production.
- Fast-forwarding `main` from CI: identical SHAs, but needs a ruleset bypass
  for a bot and is harder to audit.
