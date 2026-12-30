# ADR 0003: Core as git dependency, MIT with REUSE, private start

Status: accepted, 2026-12-11; point 2 superseded by ADR 0012

## Context

The core `@homegrown-web/core` is shared by two sites today and possibly
more later. Publishing to npm needs an npm organisation, a placeholder package
and Trusted Publishing, and it makes every version public for good. Code is
meant to be MIT; photos, texts, audio and the design are not.

GitHub Free gives private repositories no rulesets, no environment secrets or
deployment protection, no CodeQL and no secret scanning, and caps Actions at
$12 of compute a month. Public repositories get all of that and free Actions.

## Decision

1. GitHub organisation `kuenstlerseiten` (superseded by ADR 0005: English
   name, package `core`).
2. The core lives in `packages/core` (`workspace:*`) until phase 5. Then it
   moves to `homegrown-web/core` and sites install it as
   `github:homegrown-web/core#semver:^1.0.0`. The release workflow commits
   the built `dist` only into the tag; a tag ruleset makes `v*` tags
   immutable. No npm publishing; it stays an option.
3. Code is MIT. Content, photos, audio and design files are
   `LicenseRef-AllRightsReserved`. Every file is covered via `REUSE.toml`;
   core source files also carry SPDX headers because they get copied.
4. CI job `compliance` (part of `ci-ok`): `reuse lint`, production dependency
   licences against an allow-list (`scripts/check-licenses.mjs`; source and
   rules in ADR 0007), gitleaks over
   the full history.
5. Repos start private (stage A) with all deploy jobs off
   (`DEPLOYS_ENABLED=false`) and no secrets stored. Before phase 3 the repo
   becomes public (stage B) and gets rulesets, environments and deployments.

## Consequences

- No npm account, no token, no publish step to secure.
- Git installs are slower than registry installs and need the tag to contain
  `dist`; Renovate handles tag updates.
- In stage A protection rests on discipline and Claude Code's deny list; the
  dev site does not exist yet, previews are local.
- The licence check can block a useful dependency; exceptions go into
  `REVIEWED` with a reason.
