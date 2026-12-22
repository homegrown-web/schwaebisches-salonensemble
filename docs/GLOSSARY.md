# Glossary

Terms agreed with /po (German term — meaning — code name).

- **Projektgerüst** — the empty but complete workspace (site, core, Worker,
  every CI script) that later features build on; phase 1, issue #3 —
  project skeleton
- **Worker-Stub** — Worker route that is reserved but has no logic yet and
  answers `501 Not Implemented` without visitor text — worker stub
- **404-Seite** — page served with status 404 for every path that is neither
  an asset nor a redirect; links back to the home page and the enquiry form;
  issue #10 — not-found page
- **UI-Strings** — visitor microcopy per locale (headings and links of
  system pages, buttons, form messages); written by development, approved by
  the maintainer, not editable in the CMS; `site/src/i18n/ui.ts` — UI strings
- **Kopfzeile** — sticky header on every page: wordmark, jump links to the
  home page sections and the enquiry action; up to 700 px only the enquiry
  button; issue #29 — site header (`SiteHeader.astro`)
- **Sprunglink** — link in the header to a section of the home page
  (`/#hoeren`) — jump link
- **Skip-Link** — first Tab stop of every page, visible only on focus, leads
  to `main` — skip link
- **Faktenband** — band on the surface colour directly below the hero: a few
  short facts, each a large value with a small label; content collection
  `facts`; issue #40 — fact band (`FactBand.astro`)
- **Anlass-Karte** — card in the section „Anlässe“ (`#anlaesse`):
  kind, title, description, line-up, duration and an enquiry link; no
  fee since #157. The last card (`anyOccasion`) invites any occasion and
  links to the form with „Sonstiges“ preselected; content collection
  `occasions`; issues #46, #157, #170 — occasion card (`Occasions.astro`)
- **Beispielabend** („Ihr Abend, Ihre Musik“) — last card after the programmes in the section „Hören“
  (`#hoeren`): an example evening, each part with its style, and an enquiry
  link; `programmes.mix` in the content collection `listen`; issue #184 —
  example evening (`Programmes.astro`)
- **Anlass-Slug** — URL value of an occasion (`hochzeit`, `gala-dinner`),
  stored with the occasion; the enquiry form preselects it from
  `?anlass=<slug>` — occasion slug
- **Ensemble-Mitglied** — musician listed in the section „Das Ensemble“
  (`#ensemble`) with name, instrument and role, optionally a focus
  („Schwerpunkt“, below the role, #163) and a link to their own website;
  content collection `ensemble`; issue #53 — member
  (`Ensemble.astro`)
- **Indexierbare Seite** — page that search engines may list: it has an entry
  in the content collection `pages` and is in the sitemap; every other page
  (404, result pages of the form) is `noindex`; issue #200 — indexable page
