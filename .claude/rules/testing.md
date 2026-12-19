---
paths:
  - "**/*.test.ts"
  - "**/*.spec.ts"
  - "**/e2e/**"
  - "**/fixtures/**"
---

# Writing tests in this repo

A test is a specification that is locked after the red phase. Write it so it
stays true when editors change content and when later features add to the
page, and fails only when the promised behaviour breaks. Read by the `tester`
(before writing) and the `reviewer` (when judging tests).

## Does the test earn its place? (ADR 0010)

Write a test only if it can fail for a reason the file under test does not
already state: behaviour, a limit a criterion names, agreement with a second
source (e.g. `.nvmrc`), or a failure that would otherwise stay silent (a
secret in config, the Worker running for every path). Configuration, CI
workflows and docs get no test of their own otherwise; their proof is the
real run. Never re-implement a tool's semantics in a test (GitHub
expressions, semver ranges, Renovate rules).

## Assert behaviour, not today's values

- Editorial content is input, not expectation. Texts and flags in
  `site/src/content/**` belong to the authors and change only at their request
  (ADR 0006). Never retype them in a test and never assert their values
  (`draft: true`, a heading). Assert that the page renders what the entry
  holds: read the entry with `readEntry`/`text` from `site/tests/content.ts`
  inside the test (never match raw YAML), or assert roles and structure
  instead of wording.
- UI strings belong to development: import them from `site/src/i18n/ui.ts`
  instead of retyping them.
- No change detectors: do not restate values that already live in the repo
  (token hex values from `tokens.css`, config files, the size of today's
  photo). Compare against the source (`var(--token)` through a probe element,
  `statSync(original).size`) or test the limit the criterion names (≤ 2400 px,
  ≥ 44 × 44 px, 4.5:1).
- Exact design measurements (heights, line breaks, spacing) are checked in
  review against the CI screenshots, not by locked tests. Test them only when
  the criterion states them as a hard requirement, and then with tolerance.

## Stay independent of other features

- Keyboard tests must not assume what comes first on the page. Tab until the
  element has focus (bounded, e.g. 20 presses) unless the criterion is about
  the order itself. A skip link or header added later must not break them.
- Locate elements by role and accessible name inside their own section
  (`page.locator("#top").getByRole(…)`), not by position on the page.

## Pick the cheapest level that proves the criterion

- Pure logic, schemas, config → Vitest next to the code.
- Files in the build → `site/e2e/*-dist.spec.ts`; read files inside the test,
  not at module top level (a missing `dist` must fail that spec only, not the
  listing of every spec).
- Browser (Playwright) only for what needs a rendered page: structure and
  rendering checks (levels below); files are read without a page.
- E2E levels (ADR 0009): **files** (`*-dist`, `*-source`: once, no page),
  **structure** (DOM structure and content that cannot depend on engine or
  width: tag `@structure`, runs once in Chromium at `mobile`, or at the
  one other width the test checks today, e.g. the header's five links at
  `desktop`), **rendering**
  (everything else: both engines). Unsure → rendering.
- Viewport (ADR 0009): import `test` from `site/e2e/support/test.ts` and
  declare a preset from `site/e2e/support/viewport.ts`
  (`test.use(mobile)` / `test.use(desktop)`, one `describe` per preset for a
  test about both widths). No `setViewportSize` for 390 or 1280 px; it stays allowed, with a comment,
  for a width or a height the presets do not cover (e.g. a 900 px height an
  assertion depends on).
- Before writing a helper (token probe, font probe, tab-to), look in
  `site/e2e/support/` and `site/tests/`; put new shared Playwright helpers in
  `site/e2e/support/`.

## Accessibility scans (axe)

- The page gate `site/e2e/a11y.spec.ts` scans every built page in its
  initial state. Do not add an axe test for a new section or page.
- A state after an interaction that shows new markup (error summary,
  confirmation, loaded embed, a bar once shown) is scanned in its section's
  spec with `expectNoAxeViolations(page)` from `site/e2e/support/axe.ts`,
  in a test tagged `@a11y`. Never build an axe scan in a spec
  (docs/reference.md, Accessibility).

## Hygiene

- Only necessary tests (maintainer, 16 Dec 2026): one test per criterion
  where one is enough. No test that repeats a check another test or the
  page gate already makes. Keep the codebase small.
- Name tests after the criterion and cite it: `… (AC3)`.
- Deterministic: `TZ=Europe/Berlin`, injected clock, mail, fetch and R2;
  web-first assertions, never `waitForTimeout`.
- Snapshots only for the generated Sveltia config, where a site has a CMS
  (ADR 0008).
- `fast-check` is not installed yet; adding it needs my approval.
- Format and lint test files before committing:
  `pnpm exec prettier --write <files>` and `pnpm exec eslint <files>`.
