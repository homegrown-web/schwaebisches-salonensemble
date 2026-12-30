# 0011 — Short path from a finished design to code

- Status: accepted ("core" now means the shared technology in the site
  template: 0012)
- Date: 2026-12-22
- Refines: 0010 (proportionate workflow)

## Context

A design reached the site through a handoff of its own (design files, a
detailed `HANDOFF.md`, screenshots, a separate pull request), then a plan,
tests, implementation and up to three review rounds. For #170 the handoff
alone took two versions with 18 screenshots before any site code existed.

The stored design files add little independence from Claude Design: they need
its runtime to render, and that is not published here (#150). What stays
readable without it are the screenshots and `HANDOFF.md`.

## Decision

`/design-build` takes a finished design to a pull request with one approval
in between. The artifact is the input for building; the repo keeps what
must outlive it.

1. **What the repo records:** screenshots of the final version and a short
   `HANDOFF.md` (decisions, new texts, open points), in the same pull request
   as the code. The code is the source of truth for the site.
2. **Design fidelity** is checked by comparing screenshots at the design's
   widths, not by tests.
3. **Tests** come first, written by the `tester` and locked, only for criteria
   with behaviour.
4. **Review** is one round in a fresh context; a second only after BLOCKING
   findings, or after larger fixes that followed the review.
5. **The full e2e suite** runs in CI; locally only the specs the change
   adds or touches.

Unchanged: the hard rules in CLAUDE.md, all CI jobs, no copied design
HTML/CSS, new tokens need approval. `/handoff` and `/feature` stay for designs
that need an ADR, touch the core's public API, or are built later or by
someone else.

## Consequences

- One pull request and one approval before it, instead of two pull requests.
- The site and its record stay usable without Claude. The editable design does
  not: whoever wants to keep it exports it from Claude Design.
- An artifact can change while it is being built. The skill reads it again
  before the review and stops if it did.
- Failures in older e2e specs show up in CI, later than before.

## Alternatives considered

- **Artifact only, nothing in the repo:** the built version could not be
  told from later edits, and decisions that the design does not show (no
  JavaScript, form values) would be lost.
- **Full bundle as before:** more files and a second pull request, for files
  that do not render on their own.
- **Shortening `/feature` itself:** larger changes still need its separate
  plan and handoff.
