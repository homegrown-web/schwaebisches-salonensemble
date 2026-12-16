# 0009 — E2E test levels and one place for the viewport

- Status: proposed
- Date: 2026-12-15

## Context

Every spec in `site/e2e` runs in four Playwright projects: Chromium and
WebKit, each at 390 px (`mobile`) and 1280 px (`desktop`). On 15 Dec 2026
that was 207 tests per project, 828 in CI, for about 7 minutes of the `e2e`
job that every PR and every push to `dev` waits for (issue #82).

Much of it is duplicate work:

- 13 specs set their widths themselves: 11 with `setViewportSize`,
  `enquiry-bar` and `enquiry-bar-states` with `test.use({ viewport })`.
  Each width-specific test then runs in both width projects of an engine;
  the "390 px" test in a `desktop` project runs without touch or mobile
  emulation.
- Checks of structure and content (order, headings, attributes, no script)
  cannot depend on engine or width, yet run four times.
- Checks of built files (`*-dist.spec.ts`, `*-source.spec.ts`) open no page,
  yet also run four times.

`.claude/rules/testing.md` asks for "the cheapest level that proves the
criterion", but no rule says where the viewport is set, and nothing
enforces either. Every new section adds to the duplicates four times over.

Where axe runs is settled by #83: `a11y.spec` scans every built page in
its initial state; a section's spec scans a state reached by interaction
through `site/e2e/support/axe.ts`.

## Decision

E2E tests belong to one of three levels, and each browser test declares its
viewport through a shared preset. Playwright projects name the engine only.

### Levels

| Level         | What belongs here                                                                                                                                                                                                 | Where it runs                                                                                                                                                                                                                                                                                                  |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Files**     | Checks of files in the build or the source: `*-dist.spec.ts`, `*-source.spec.ts`, and specs that read no page (`axe-source.spec.ts`)                                                                              | Once, in the `chromium` project, without a page. The `webkit` project ignores these files through `testIgnore`.                                                                                                                                                                                                |
| **Structure** | DOM structure and content whose result cannot depend on the engine and is checked at one width: landmarks, order, headings, lists, attributes, labels, `noopener`, no `script` in an element, entry text rendered | Once, in Chromium. Tests carry the tag `@structure`; the `webkit` project skips them with `grepInvert: /@structure/`. They declare the `mobile` preset, unless the test checks one other width today (then it keeps that preset, e.g. the header's five links and the `listen-programmes` items at `desktop`). |
| **Rendering** | Everything that can differ by engine or width: layout, overflow, visibility, computed style and tokens, sizes of targets, focus and keyboard, network requests, scrolling, contrast, axe                          | In both engines, at each preset the test declares.                                                                                                                                                                                                                                                             |

When a test is unsure between structure and rendering, it is rendering.
A test that reads files but sits in a browser spec (`a11y.spec`'s checks of
`dist`, `hero.spec`'s built image sizes) moves to an `*-dist.spec.ts` in its
refactor, so it runs once; until then it stays where it is. A test that checks visibility (`checkVisibility()`, `toBeVisible`, focusability) is rendering.

### Viewport

- The Playwright projects are `chromium` and `webkit`. They set no
  viewport; their names never contain a width.
- `site/e2e/support/viewport.ts` exports the presets. Each preset also sets
  a custom fixture option `viewportPreset` (`"mobile"` or `"desktop"`), so
  the guard reads the declared preset instead of comparing viewport values
  with Playwright's default:
  - `mobile`: 390 × 844, `hasTouch`, `isMobile`;
  - `desktop`: 1280 × 800.
- A spec declares its width with `test.use(mobile)` or `test.use(desktop)`,
  at file or `describe` level. A test about both widths sits in one
  `describe` per preset, and the preset's name is part of the title.
- Specs import `test` and `expect` from `site/e2e/support/test.ts`. Its
  automatic fixture fails any test that uses `page` or `context` while
  `viewportPreset` is unset (no preset declared), with a message naming the presets. Files-level specs, which use
  no `page`, may keep importing from `@playwright/test`.
- `setViewportSize` is no longer used for 390 or 1280 px. It stays allowed
  for a width or a height the presets do not cover, with a comment why.
- WebKit at the `mobile` preset runs WebKit's touch and mobile emulation at
  390 px, without the iPhone 15 user agent of today's `mobile-webkit`
  project: no spec reads the user agent or the project name (checked in
  #97).

### Coverage

No coverage is lost. Every engine × width combination that a test checks
today is still checked:

- Rendering tests that cover both widths today, through the two width
  projects or through their own `setViewportSize`, declare both presets
  and run in both engines.
- Rendering tests that set one width themselves keep exactly that width,
  in both engines. Structure tests that set one width themselves keep that
  width as their preset.
- Rendering tests that set no width today and whose result depends on it
  (`hero`, `home`, `not-found`) declare both presets.
- `a11y.spec` scans every page at both presets in both engines.
- The axe scans of states after an interaction (`enquiry-form-states`,
  `enquiry-bar-states` and #91–#93) run in both engines, at every preset
  where the state exists. The enquiry bar exists at `mobile` only.

What runs less often are only duplicates: structure checks run once
instead of four times, Files checks once instead of four times, and no
width-specific test runs twice per engine.

### Refactoring locked specs

The specs of earlier issues are locked tests. Moving them to this ADR
follows these rules:

- Commits are `refactor(test):` and carry
  `Test-Change-Approved: <link to the refactor issue>`.
- Every assertion stays verbatim. A test only moves: it gets the
  `@structure` tag, a preset instead of `setViewportSize`, a `describe` per
  preset, a new import of `test`, or a new file. Titles may gain the
  preset's name. Unrolling a loop over widths into one `describe` per
  preset, with the loop body verbatim, counts as a move. The preset's
  height replaces the loop's height; where an assertion depends on the
  height, the test keeps that height with `setViewportSize` and a comment.
- Each refactor PR lists every old test with where it runs now (level,
  presets, engines). The reviewer checks that list against the diff and
  treats a missing or changed assertion as BLOCKING.

## Inventory

Every spec in `site/e2e` except `deployed/` and `smoke/`, as on `dev` on
15 Dec 2026: 28 files, including `enquiry-bar-states` from #90. "Today" names the widths the
spec sets itself; all specs also run in all four projects. S = structure,
R = rendering, F = files.

| Spec                             | Today     | Level of its tests                                                                                                                                                                                                                                                                                                                                                                                                    | Presets after                                     | Group |
| -------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ----- |
| `a11y.spec`                      | none      | R: every page scan; F: "includes the start page" and "built site exists for the a11y gate" (they read `dist`, no page)                                                                                                                                                                                                                                                                                                | both                                              | e     |
| `axe-helper.spec`                | none      | R: both self-tests of the helper                                                                                                                                                                                                                                                                                                                                                                                      | both                                              | e     |
| `axe-source.spec`                | none      | F                                                                                                                                                                                                                                                                                                                                                                                                                     | —                                                 | a     |
| `enquiry-bar.spec`               | 390, 1280 | R: all (visibility while scrolling, focus, overflow; "no bar" at 1280 px and without JavaScript)                                                                                                                                                                                                                                                                                                                      | mobile; desktop for the "no bar at 1280 px" group | d     |
| `enquiry-bar-states.spec` (#90)  | 390       | R: the scan of the shown bar                                                                                                                                                                                                                                                                                                                                                                                          | mobile                                            | d     |
| `enquiry-form-dist.spec`         | none      | F                                                                                                                                                                                                                                                                                                                                                                                                                     | —                                                 | a     |
| `enquiry-form-states.spec` (#87) | none      | R: both scans                                                                                                                                                                                                                                                                                                                                                                                                         | both                                              | e     |
| `enquiry-form.spec`              | 390, 1280 | S: section position and form target, reassurances, three of the field tests (AC2: radio fieldsets, required marker, input types), plain POST form (AC3 first test), both preselection tests (AC5); R: "every other visible control has a visible label" and the honeypot test (AC2, they check visibility and focus), the POST as navigation, the four validation tests and the confirmation (AC4), and AC6 per width | S at mobile; R both                               | e     |
| `ensemble.spec`                  | 390, 1280 | S: position, member list, link attributes, photo alt and the enquiry link, no script; R: overflow and 44 px, contrast                                                                                                                                                                                                                                                                                                 | S at mobile; R both                               | b     |
| `fact-band.spec`                 | 390, 1280 | S: position and hidden heading, list order, no script; R: viewport fit per width, contrast                                                                                                                                                                                                                                                                                                                            | S at mobile; R both                               | b     |
| `fonts-dist.spec`                | none      | F                                                                                                                                                                                                                                                                                                                                                                                                                     | —                                                 | a     |
| `footer-dist.spec`               | none      | F                                                                                                                                                                                                                                                                                                                                                                                                                     | —                                                 | a     |
| `footer.spec`                    | 390, 1280 | S: both footer tests per page (landmark and order, navigation and links), legal pages; R: the layout tests per width                                                                                                                                                                                                                                                                                                  | S at mobile; R both                               | d     |
| `frame.spec`                     | 390, 1280 | S: position, description list, ordered steps, no script; R: numbers hidden from AT (it checks that the number is rendered, `offsetParent`), overflow and contrast per width                                                                                                                                                                                                                                           | S at mobile; R both                               | c     |
| `header-dist.spec`               | none      | F                                                                                                                                                                                                                                                                                                                                                                                                                     | —                                                 | a     |
| `header.spec`                    | 390, 1280 | S at `desktop`: nav order and wordmark target (it sets 1280 px today; at 390 px four links are hidden); S at `mobile`: no script; R: wordmark style, the 1280 px and 390 px layouts, skip link, sticky, outline and contrast, `/#top` target, focus under the header                                                                                                                                                  | S at desktop or mobile as noted; R both           | d     |
| `hero.spec`                      | none      | S: order and texts, action target and arrow, no script; R: photo loading attributes and network, built image sizes (reads `dist`, could be F), layout and tokens, keyboard and 44 px                                                                                                                                                                                                                                  | S at mobile; R both                               | b     |
| `home.spec`                      | none      | S: German and title, no `/de/` route; R: tokens on `:root`, fonts, body font size (both tests)                                                                                                                                                                                                                                                                                                                        | S at mobile; R both                               | b     |
| `listen-programmes-source.spec`  | none      | F                                                                                                                                                                                                                                                                                                                                                                                                                     | —                                                 | a     |
| `listen-programmes.spec`         | 390, 1280 | S at `desktop`: group heading, no script (its `goto` helper sets 1280 px today); R: the items at `desktop` (they check the items' vertical order with `getBoundingClientRect`), one column at 390 px, overflow and contrast per width                                                                                                                                                                                 | S at desktop; R both                              | c     |
| `listen.spec`                    | 390, 1280 | S: position, the link without JavaScript, the recordings, no script beyond the video; R: no request to YouTube before interaction, the button (AC2 second test, it checks `toBeVisible`), the swap to the iframe, the keyboard, overflow and contrast                                                                                                                                                                 | S at mobile; R both                               | c     |
| `not-found-dist.spec`            | none      | F                                                                                                                                                                                                                                                                                                                                                                                                                     | —                                                 | a     |
| `not-found.spec`                 | none      | R: all (status and page, script requests, Tab order, layout and tokens)                                                                                                                                                                                                                                                                                                                                               | both                                              | d     |
| `occasions.spec`                 | 390, 1280 | S: position, list and description lists, the enquiry links, no script; R: overflow and 44 px, one column at 390 px, contrast                                                                                                                                                                                                                                                                                          | S at mobile; R both                               | b     |
| `quotes.spec`                    | 390, 1280 | S: position, blockquotes, no script; R: overflow and contrast per width                                                                                                                                                                                                                                                                                                                                               | S at mobile; R both                               | b     |
| `redirects-dist.spec`            | none      | F                                                                                                                                                                                                                                                                                                                                                                                                                     | —                                                 | a     |
| `references-dist.spec`           | none      | F                                                                                                                                                                                                                                                                                                                                                                                                                     | —                                                 | a     |
| `references.spec`                | 390, 1280 | S: position, figures, references, no script; R: overflow per width, one row at 1280 px, stacked at 390 px, contrast                                                                                                                                                                                                                                                                                                   | S at mobile; R both                               | c     |

### Follow-up issues

Cut after this ADR is accepted, in this order. Each refactor issue lists
its specs and carries the rules above.

- **(a) Config, presets, guard and tags.** Two engine projects; `chromium`
  runs the Files specs, `webkit` ignores them and skips `@structure`;
  `support/viewport.ts`; `support/test.ts` with the guard and its tests.
  The F specs need no change. Until (b)–(e) land, the guard must not fail
  the specs that are not moved yet: it is switched on per spec, by import,
  and the last refactor issue makes the import mandatory. Decided in #97:
  ESLint's core rule `no-restricted-imports` forbids importing `test` from
  `@playwright/test` in `site/e2e/**/*.spec.ts`, except in the Files specs.
  It needs no dependency, shows in the editor, and does not match text.
  During the rollout, the config's `movedSpecs` list sends a moved spec to
  the engine projects; #101 removes the list with the width projects.
- **(b)** `home`, `hero`, `fact-band`, `occasions`, `quotes`, `ensemble`.
- **(c)** `listen`, `listen-programmes`, `references`, `frame`.
- **(d)** `header`, `footer`, `not-found`, `enquiry-bar`,
  `enquiry-bar-states`.
- **(e)** `enquiry-form`, `enquiry-form-states`, `a11y`, `axe-helper`, and
  the state scans of #91–#93 that exist by then.

## Consequences

- Fewer tests per CI run. A rough estimate from the inventory: about 330
  instead of 828, mainly because structure and Files checks run once and
  no width-specific test runs twice per engine. The real number is
  measured in (a) and in each refactor PR, not promised here.
- Every new spec picks a level and a preset; the guard catches a missing
  preset at once.
- Projects no longer double as widths, so a test title says which width
  it checks.
- `site/scripts/screenshots.mjs` sets its own widths and is not affected.
- Refactoring 19 locked browser specs takes
  four PRs with test-change approval; the 9 Files specs need no change.
  The rules above keep them reviewable.

## Alternatives considered

- **Projects own the viewport** (today's model, with the per-spec
  `setViewportSize` calls removed). Rejected: every test still runs at
  both widths by default, so structure checks and width-specific tests keep
  their duplicates, and a test cannot say "this is about 390 px" without
  fighting its project.
- **Structure checks against the built HTML** with regular expressions or
  an HTML parser, without a browser. Rejected: it rewrites every structure
  assertion instead of moving it, regular expressions are brittle for
  nested markup, and a parser is a new dependency.
- **Dropping desktop WebKit.** Rejected: it loses coverage of Safari on
  macOS for layout and navigation, which matters for this audience.
- **Sharding alone.** Rejected: the wall time drops, but runner minutes
  grow and the duplicates stay.
- **Spec files per level** (`*-structure.spec.ts`, ignored by WebKit).
  Rejected by the maintainer on 15 Dec 2026: every section spec would be
  split in two; a tag moves a test without moving its file.
- **A source check for the viewport** (grep each spec for a preset).
  Rejected by the maintainer on 15 Dec 2026: text matching misjudges
  helpers and `beforeEach`, as the AC5 source check of #83 showed; the
  runtime fixture checks the test that actually runs.
