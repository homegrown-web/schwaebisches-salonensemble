# ADR 0005: English naming, internationalisation, accessibility target

Status: accepted, 2026-12-13; there is no shared package `core` any more, i18n
helpers follow ADR 0012, point 3

## Context

Sites will be multilingual (German first, English for bookings and press,
possibly more). German names (`kuenstlerseiten`, `kern`) do not suit that,
and "KERN" is also the name of the German public-sector UX standard.
Accessibility (WCAG/BITV) matters to us but is not a legal duty for these
sites.

## Decision

1. All technical names are English: the GitHub organisation (`homegrown-web`) and the shared package `@homegrown-web/core` in
   `packages/core`.
2. Internationalisation is a core capability: Astro i18n routing with German
   at `/` and other locales under `/<locale>/`, content per locale folder,
   translated slugs, `hreflang`, locale-aware formatting, UI strings per
   locale. A site may stay monolingual.
3. Accessibility target WCAG 2.2 AA. CI fails on axe `critical`/`serious`
   findings; documented exceptions are allowed. Token contrast is tested.
   Where axe scans run: issue #83 and `docs/reference.md` (Accessibility);
   in which engines and widths: ADR 0009.
4. Form and UI patterns follow the KERN UX-Standard as a reference. KERN is
   not a dependency and its look is not adopted.

## Consequences

- Every visitor-facing string needs a locale; components cannot hold text.
- The core gets a small i18n module and default strings (de, en).
- One extra CI step (`test:a11y`). Exceptions keep it from blocking work
  that is accessible enough in practice.
- No full BITV audit; a manual keyboard and screen-reader pass before
  go-live instead.
