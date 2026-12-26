# Reference — read the section you need, when you need it

CLAUDE.md holds only the rules. This file holds the facts.

## Stack (decided)

| Area | Choice |
|---|---|
| Framework | Astro 7, fully static output, no client framework |
| Styling | Plain CSS with custom properties, component-scoped CSS. **No Tailwind.** |
| Types | TypeScript `strict` + `noUncheckedIndexedAccess`; pinned to 6.0.x until `@astrojs/check` and `typescript-eslint` support 7 |
| Hosting | Cloudflare Workers with Static Assets (not Pages); wrangler env `dev` = separate Worker; unknown paths get `404.html` with status 404 (`assets.not_found_handling: "404-page"`) |
| Worker | Runs only for `/api/*` (contact form) and, on sites with a CMS, `/oauth/*` (Sveltia login) via `assets.run_worker_first`; a site without a form needs no Worker (ADR 0008). This site: `/api/*` only. No other server code, no content API. Large downloads (Julia's press originals) come from a public R2 bucket on a subdomain, not through the Worker |
| Deploy | GitHub Actions + Wrangler only |
| CMS | Only on sites where editors maintain content regularly (Julia; ADR 0008). The Ensemble has none: authors send texts, development enters them verbatim through a PR. Where a CMS exists: Sveltia CMS at `/admin/` on production, GitHub backend, **writes to branch `dev`**; OAuth handled by the site Worker |
| Form | `POST /api/enquiry`, `send_email` binding that reaches only addresses verified in the account (recipient as Worker secret), `Reply-To` = sender if they left an email address |
| Spam | Honeypot, minimum fill time (where the form sent a time stamp), size limit, rate limit. No Turnstile for now (owner, 14 Dec 2026); it follows as its own issue if spam arrives |
| Fonts | Playfair Display (display, weight token `--font-weight-display`) + Jost from the Fontsource packages (`@fontsource-variable/playfair-display`, `@fontsource/jost`, OFL-1.1), loaded with the Astro Fonts API `local` provider and served from our own domain. Nothing is fetched from Google, neither at build time nor at runtime |
| Images | `astro:assets`, AVIF/WebP. On sites with a CMS, Sveltia converts uploads to WebP, max 2400 px |
| Video | YouTube via youtube-nocookie.com, two-click consent. Never in git |
| Analytics | No Web Analytics, no measuring tool of our own (#161); Cloudflare itself stores single page views with IP address for about 31 days, visible in the dashboard under Observability even with invocation logs off; the privacy policy says so and commits us to use them only to detect errors and attacks. Cloudflare also uses part of the technical data ("Network Data") for its own purposes: detecting threats across its network and improving its services (#231). No cookies, no consent banner |
| Logs | Workers Logs on for console output (errors); invocation logs off, as they store request headers incl. `cf-connecting-ip` (#161). `env.dev` inherits `observability` |
| Packages | pnpm (version in `packageManager`), Node in `.nvmrc`; `minimumReleaseAge`, `allowBuilds` allow-list |
| Updates | Renovate, weekly (Monday before 4 am), `minimumReleaseAge` 3 days; all minor, patch and digest updates in one PR, which automerges only when every update in it may (dev tooling, Actions); majors and security PRs separate (#135). Holds in `.github/renovate.json`: TypeScript at 6.0.x (see Types), Node and `@types/node` at the major in `.nvmrc`; lifting a hold is its own issue. Vulnerabilities (ADR 0007): Renovate opens security PRs from OSV and GitHub alerts at once, labelled `security`; pnpm's own `minimumReleaseAge` (3 days, `pnpm-workspace.yaml`) can still hold a fix back for up to 3 days; for an urgent one the owner adds the package to `minimumReleaseAgeExclude` by hand. Dependabot alerts: the owner switches them on in the repository settings (stage B, `docs/einrichtung.md`), a manual step Claude does not take; no scheduled scan of our own until more than one site uses the core |
| Core package | `packages/core` with `workspace:*` until phase 5; then its own repo `homegrown-web/core`, consumed as git dependency `github:homegrown-web/core#semver:^1.0.0`. The release workflow builds `dist` into each `v*` tag; a tag ruleset forbids moving or deleting tags. Changesets for versions and changelog. npm stays optional |
| Licensing | Code MIT; content, photos, audio, design `LicenseRef-AllRightsReserved`; fonts OFL-1.1 (site only, never in the core); REUSE 3.x via `REUSE.toml`; dependency licence allow-list in `scripts/allowed-licenses.json`, sourced from the Blue Oak Council list (ADR 0007) and read by `scripts/check-licenses.mjs`. **Dependency rule:** whatever ends up in `dist/` or in the Worker bundle (fonts, client JS, Worker runtime libraries) is a `dependency` and so passes the licence check (`pnpm -r licenses list --prod`); pure build and test tools are `devDependencies` |
| Repos | Organisation `homegrown-web` (ADR 0005). Private until the skeleton stands, public before phase 3 (see `docs/einrichtung.md`). Never put secrets in them |

## Branches and environments (ADR 0001)

| Branch | Receives | Deploys to | Protection |
|---|---|---|---|
| `feature/*`, `fix/*` | your commits | nothing (CI runs on the PR) | — |
| `dev` (default) | squash-merged PRs; on sites with a CMS also content commits | dev site (Cloudflare Access, `noindex`) | PR + `ci-ok`; on sites with a CMS the editor team may push content only (ADR 0008) |
| `main` | merge commits from `dev` only | production | PR from `dev` + `ci-ok` + `dev-verified` |

- `dev` deploys only after `ci-ok`. `dev-verified` is a commit status set after
  Playwright + axe + header checks pass against the deployed dev site.
- `dev` → `main` always as a merge commit. Hotfixes also go through `dev`.
- The dev Worker sends form mails only to the maintainer with a `[DEV]`
  subject prefix (`SUBJECT_PREFIX` in `env.dev`, recipient in its own
  `ENQUIRY_TO` secret).

## Repository layout (phase 1)

```
.claude/           agents, skills, hooks, settings (committed)
.github/           workflows, renovate.json, PR template
packages/core/     shared technology only
site/              Salonensemble site: components, styles, content, pages
design/            design reference — read only, never imported by code
docs/              plan.md, reference.md, adr/, GLOSSARY.md, einrichtung.md
scripts/           CI helpers (licence and budget checks)
```

Tests: unit tests (`*.test.ts`) next to the code, run in Node by
`pnpm test:unit` with v8 coverage; Worker contract tests
(`site/worker/*.worker.test.ts`) in workerd via `@cloudflare/vitest-plugin`
(`pnpm test:worker`); Playwright specs in `site/e2e/`, axe specs tagged
`@a11y`. `site/wrangler.jsonc` stays plain JSON (no comments, no trailing
commas) so tests can `JSON.parse` it.

Core (`packages/core`) contains: content schemas (Zod) plus the matching
Sveltia field definitions from one source; calendar module; media module; form
handler; OAuth routes (sites with a CMS); SEO (meta, OG, sitemap, JSON-LD, `llms.txt`;
until phase 5 in the site, `site/src/seo/`, without `llms.txt`); unstyled
building blocks (two-click video, gallery/lightbox, audio player, form fields,
event list); the reusable CI workflow. Package name `@homegrown-web/core`.

## Design source (Salonensemble)

- Historical: `design/salonensemble/Startseite - hell.dc.html` (Claude
  Design export, 11 Dec 2026) was the binding design for the first build.
  The code has moved on since; it is the reference now, not this file. Screenshots: `design/salonensemble/reference/*.png`.
- The `.dc.html` needs Claude Design's runtime (`support.js`) to render.
  That runtime is Anthropic's code and is not kept in the repo (#150), so
  the file does not render on its own. Read it as source for copy, spacing,
  structure and the data arrays — not as code; the screenshots show the look.
- Its arrays (cases, quotes, tracks, programs, refRows, facts, steps, members,
  reassure) become content collections.
- Built so far: collection `hero` (`site/src/content/hero/<locale>/hero.yaml`,
  schema `site/src/schemas/hero.ts`), photo in `site/src/assets/hero/`. The
  design's scrim colour `rgba(36,9,13,…)` is mapped to tints of `--color-text`.
- Collection `facts` (`site/src/content/facts/<locale>/facts.yaml`, schema
  `site/src/schemas/facts.ts`) for the fact band below the hero (#40). Its
  label shade is 68 % of `--color-text` on surface; the design's 64 % misses
  4.5:1.
- Collection `occasions` (`site/src/content/occasions/<locale>/occasions.yaml`,
  schema `site/src/schemas/occasions.ts`) for the occasions & prices section
  `#anlaesse` (#46). Term and footnote shade is 64 % of `--color-text` on
  page; the design's 52 % misses 4.5:1. Card links are bordered buttons
  (`CardAction.astro`, #184). Up to 700 px the example cards collapse, as do
  the programmes in `#hoeren` (`CollapsibleCards.astro`): the HTML ships them
  open, and an inline script right after each list adds the buttons.
- Collection `quotes` (`site/src/content/quotes/<locale>/quotes.yaml`, schema
  `site/src/schemas/quotes.ts`) for the quotes section `#stimmen` after the
  occasions (#48). Source shade is 72 %, detail shade 64 % of `--color-text`
  on page; the design's 58 % and 42 % miss 4.5:1.
- Collection `references` (`site/src/content/references/<locale>/references.yaml`,
  schema `site/src/schemas/references.ts`) for the section `#referenzen` after
  the listening section (#51): photos in `site/src/assets/references/` with
  alt, caption and an optional focal point (`focus`, CSS `object-position`),
  and the references (occasion, client or place, line-up). One `ul` of `dl`s
  for all widths: a three-column grid from a 720 px container, stacked below;
  field labels are visually hidden per reference, the wide column heads are
  `aria-hidden`. Caption, line-up and column-head shade is 66 % of
  `--color-text` on page; the design's 50–64 % miss 4.5:1.
- Collection `frame` (`site/src/content/frame/<locale>/frame.yaml`, schema
  `site/src/schemas/frame.ts`) for the section `#rahmen` after the references
  (#52): practical facts (term, value) as one `dl`, and the steps from enquiry
  to contract (title, text) as an `ol`. Step numbers come from the order
  (`01`, `02`, …) and are `aria-hidden`, so the list numbers them once. Fact
  values are 74 % of `--color-text` on page (as designed), step texts 68 % on
  surface (the design's 66 %, raised to the surface shade used elsewhere).
- Collection `ensemble` (`site/src/content/ensemble/<locale>/ensemble.yaml`,
  schema `site/src/schemas/ensemble.ts`) for the section `#ensemble` (#53):
  members with name, role and an optional `https` website; group photo in
  `site/src/assets/ensemble/`. Website links open in a new tab and say so in
  a visually hidden UI string. The design's fixed two member columns become
  `auto-fit` columns, one on phones.
- Collection `pages` (`site/src/content/pages/<locale>/<page>.yaml`, schema
  `site/src/schemas/pages.ts`) for search and link previews (#200): a
  description and an optional title. A page is indexable exactly when it has an
  entry: `Base.astro` takes the entry's name as `page` and renders
  `PageMeta.astro` (canonical, Open Graph, `MusicGroup` JSON-LD on the home
  page); `page={null}` gives `noindex`. `/sitemap.xml` lists the same entries.
  URLs use `siteOrigin` (`site/src/site.config.ts`) in every build. The preview
  image is cropped from the hero photo.
- Collection `listen` (`site/src/content/listen/<locale>/listen.yaml`, schema
  `site/src/schemas/listen.ts`) for the section `#hoeren` after the quotes
  (#49): intro texts, YouTube video id and title, poster (the
  design's `probe-selfie.jpeg`, identical to `site/src/assets/hero/hero-3.jpeg`,
  so the entry points there), recordings with title, composer and a compressed
  file under `site/public/audio/`. The video is `ClickToLoadVideo.astro`: the
  HTML holds a link to YouTube, its script (the site's first client JS)
  swaps it for the load button and the button for a youtube-nocookie iframe.
  Lead and composer shade is 68 % of `--color-text` on surface; the design's
  64 % and 52 % miss 4.5:1. The button label is full ivory, not 82 %.
  Below the recordings, `Programmes.astro` renders the entry's `programmes`
  (#50): a level-3 group heading styled as an eyebrow, then one card per
  programme with a level-4 title, description, works and closing line. The
  description keeps the design's 70 %; works are 72 %, composers and closing
  line 64 % of `--color-text` on page, because the design's 46 % misses 4.5:1.
  The last card is an example evening (`programmes.mix`, #184) on surface with a
  link to the form that preselects nothing. The grid has one or two columns.
- Collection `footer` (`site/src/content/footer/<locale>/footer.yaml`, schema
  `site/src/schemas/footer.ts`): claim lines of the site
  footer (`SiteFooter.astro`, in the layout, on every page; #57). One `nav`
  landmark „Auf dieser Seite“ with the jump links; the legal links are a
  labelled list, not a second `nav` (owner, #57). Claim and link
  shade is 68 % of `--color-text` on surface; the design's 60 % and 66 %
  miss 4.5:1. No photo credits in the footer: they sit at the photos, as an
  optional `credit` on the ensemble photo and each reference photo (#176).
- Collection `legal` (`site/src/content/legal/<locale>/<page>.yaml`, schema
  `site/src/schemas/legal.ts`, guarded against `[PLACEHOLDER]`): title and
  sections of paragraphs for `/impressum/` and `/datenschutz/`
  (`LegalPage.astro`). YAML, not Markdown, so the guard sees the whole text.
  Provider name, address and VAT or economic ID never go into git, tests or
  logs (#160, #220): entries hold the tokens `{{PROVIDER_NAME}}`,
  `{{PROVIDER_STREET}}`, `{{PROVIDER_CITY}}` and `{{PROVIDER_TAX_ID}}`, and
  `LegalPage.astro` fills them when it renders
  (`site/src/build/provider.ts`). Only the production build reads the
  Environment secrets of the same names (`deploy-prod.yml`, build step only)
  and fails naming any that is missing; every other build shows the sample
  values „Erika Mustermann, Musterstraße 1, 12345 Musterstadt“ and
  „DE000000000“. An unknown
  token fails every build.
- `MobileEnquiryBar.astro` (home page only, #57): fixed bar with a link to
  `/#anfrage` up to 700 px. It ships `hidden` and only its script shows it,
  so without JavaScript there is none. It hides while `#anfrage` or the page
  footer is in view. While it is shown, `html.has-enquiry-bar` reserves room
  at the bottom (`scroll-padding-bottom`, `body` padding). It sits in the
  layout's `before-main` slot, early in the focus order, so keyboard focus
  never lands on it while it hides at the page end.
- Collection `enquiry` (`site/src/content/enquiry/<locale>/enquiry.yaml`, schema
  `site/src/schemas/enquiry.ts`, guarded against `[PLACEHOLDER]`): texts of
  the section `#anfrage`, the last section of the home page (#55): intro,
  reassurances, label, hint and placeholder per field (`{{NEXT_YEAR}}` in a
  placeholder becomes the year after the build's, #192), budget, line-up
  and music style labels keyed by the values in
  `site/worker/enquiry-options.ts`, the label of „Sonstiges“, and the
  `contactEmail` the error page offers. `EnquiryForm.astro` with `EnquiryField.astro` and `EnquiryChoice.astro`
  (chips are real radios, or checkboxes for the music style, covering their label) posts to `/api/enquiry`
  without JavaScript; `site/src/enquiry/enhance.ts` adds the error summary,
  the inline confirmation, the `?anlass=` preselection and the calendar button
  (`EnquiryCalendarButton.astro`, only with `showPicker()`), using only text
  already in the HTML. Result pages `/anfrage/danke/` and `/anfrage/fehler/`
  (`EnquiryResult.astro`) have no script. Label, hint and legend shade is
  68 % of `--color-text` on surface; the design's 64 %, 52 % and 44 % miss 4.5:1.
- No migration of the WordPress site: structure and texts come from this
  design only. The old site is backed up once (export, media, URL list) and
  is only a source for photos or audio the design refers to.
- Texts from the design are drafts until an ensemble author confirms them;
  they get `draft: true` in front matter until then.

| Token | Value | Use |
|---|---|---|
| page | `#FFFFFF` | background |
| surface | `#F7F1E8` | bands, form area, footer |
| text | `#2B241F` | body; tints as `rgba(43,36,31,…)` |
| accent | `#89692E` | eyebrows, prices, focus ring; darkened from the design's `#8A6A2E` for 4.5:1 on surface (#13) |
| action | `#94191B` | buttons, selected chips |
| link | `#7C1618` | links |
| gold-on-photo | `#E8B84B` | hero wordmark over the image |
| ivory | `#F0E7DA` | text on dark/photo areas |
| border | `#918A84` | component borders (chips, fields); text at 50 % on surface, ≥ 3:1 on page and surface (#17) |

Font sizes are set in rem, converted from the design's px at 16px = 1rem
(17px → `1.0625rem`), so text follows the visitor's browser font size.
Spacing, borders and outlines stay in px.

Page order: header → hero → fact band → occasions & prices (6 cards) →
quotes → listen (video + 3 tracks + 3 programs + example evening) →
references → terms & process → ensemble (8 members) → enquiry form →
footer, plus a sticky mobile CTA bar.

The header (`site/src/components/SiteHeader.astro`) is on every page through
the layout, which also owns `main` (`id="main"`, the skip-link target). Its
jump links are absolute (`/#anlaesse`), so they work from every page.
Anchors stay clear of the sticky header through one root
`scroll-padding-top` in `base.css`; sections set no `scroll-margin`.

The ensemble's signature — players swap parts mid-programme — is a deliberate
motif. Do not optimise it away.

## Placeholders and drafts

`[PLACEHOLDER]` marks content that is still missing (CLAUDE.md). Every
collection's schema comes from `collectionSchemas(buildEnv)`
(`site/src/schemas/collections.ts`), which wraps it in
`guardPlaceholders(schema, buildEnv)` (`site/src/build/placeholders.ts`):
in `production` it rejects every string containing the marker, with its
path. A new collection is added there; a unit test fails when a folder under
`site/src/content/` has no guarded schema (#70). The production deploy
builds with `SITE_ENV=production` (`deploy-prod.yml`); every other build is
`development` and allows it.
`collectionSchemas` also wraps every schema in `guardDrafts`
(`site/src/build/drafts.ts`): `production` rejects an entry with
`draft: true`, every other build accepts it (#198). Only an author's
confirmation turns the flag to `false` (ADR 0006).
Astro caches validated entries in `site/node_modules/.astro/`: to check a
production build locally, delete that folder first. CI starts without it.

## Phase 2: building blocks stay in the site

Reusable blocks built in phase 2 (click-to-load video, audio list, form
fields, …) live in `site/` and move to `packages/core` together in phase 5,
when a second site uses them (owner, #49). Keep their behaviour separate from
the site's styles so the move is mechanical.

## Scope of the core (ADR 0004)

- Sites: artists (Salonensemble, Julia Werner) and other small,
  mostly-static sites (e.g. a local farm selling rapeseed oil).
- Core modules: layout primitives, SEO/structured data, contact form, media,
  calendar, gallery, press area; later products, opening hours, directions
  (schema.org `LocalBusiness`, `Product`). Each module optional per site.
- Out of scope: checkout, payment, stock, customer accounts. Sales =
  enquiry form or an external payment link / shop service.
- Editors: only where content is maintained regularly (ADR 0008); then Sveltia
  (GitHub account) or Pages CMS (email invite), per site.
- Third-party sites need a written maintenance agreement and an exit path
  (export, handover doc) before go-live.

## Internationalisation (ADR 0005)

- Astro i18n routing: `defaultLocale: "de"`, `prefixDefaultLocale: false`;
  further locales per site under `/<locale>/`. A site may have one locale.
- Content: one folder per locale per collection
  (`src/content/<collection>/<locale>/…`); on sites with a CMS, Sveltia `i18n` with
  `structure: multiple_folders`. A missing translation means the page does
  not exist in that locale; no machine fallback text.
- Slugs are translated (`/ensemble/` ↔ `/en/ensemble/`, `/anfrage/` ↔
  `/en/enquiry/`); a translation key in front matter links the versions.
- Core provides: locale-aware date, time and number formatting (`Intl`),
  `<html lang>`, `hreflang` alternates plus `x-default`, sitemap alternates,
  a language switch that links to the translated page (or the locale home),
  and default UI strings (de, en) for its blocks, overridable per site.
- Until that core module exists, a site's UI strings live in
  `site/src/i18n/ui.ts`, typed so every locale has every string. They are
  UI microcopy (ADR 0006): development drafts, the maintainer approves,
  editors do not change them (on sites with a CMS, not in the CMS either).
- Form: labels and messages per locale; the mail to the owner does not state
  the visitor's locale (#172). iCal and JSON outputs carry the language.
- Not now: right-to-left scripts, per-locale domains, translation tooling.

## Accessibility (ADR 0005)

Target: WCAG 2.2 level AA, the basis of BITV 2.0. A strong goal, not a legal
duty for these sites (no public body; an information site is not a service
under the BFSG; micro-enterprises are exempt). Re-check per client if one
sells to consumers online and has 10+ staff or > €2 M turnover.

Gate in CI (`pnpm test:a11y`, part of `ci-ok`): axe with the tags `wcag2a`,
`wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` on every built page in every
locale. `critical` and `serious` findings fail; `moderate` and `minor` are
reported. Exceptions only in `site/tests/a11y-exceptions.ts`, each with rule,
page, reason and issue link — that is the "not mandatory" escape hatch. An
exception for a page applies to every scan of that page, in any state.

One rule for axe in the e2e specs (issue #83):
- Initial state: `site/e2e/a11y.spec.ts` is the only scan, one test per
  built page, so a failing page names itself and hides no other. A new
  section or page needs no axe test of its own.
- A state reached by an interaction that shows new markup (error summary,
  confirmation, loaded embed, a bar once shown): its section's spec scans it.
- Every scan goes through `expectNoAxeViolations(page)` in
  `site/e2e/support/axe.ts`; tags, threshold and exception filter live in
  `site/tests/a11y.ts`. No spec builds an axe scan itself. A test that scans
  carries the tag `@a11y`, so `pnpm test:a11y` runs every scan and
  `pnpm test:e2e` none; the helper refuses to run without it.

Token contrast: each site has a unit test listing its text/background token
pairs; ≥ 4.5:1 for body text, ≥ 3:1 for large text and UI borders.
Decorative pairs are listed as such. Salonensemble:
`site/src/styles/tokens.test.ts`, using the helper `site/tests/contrast.ts`
(moves to the core in phase 5). Text on photos (`gold-on-photo`, `ivory` in
the hero) and the rgba shades of `text` are not token pairs; they stay with
the manual check.

Manual, before go-live and for new page types: keyboard-only pass (skip
link, visible focus, order), one screen-reader pass (VoiceOver or NVDA),
zoom to 200 % and 400 % width reflow, `prefers-reduced-motion`.

Never: accessibility overlay widgets, colour as the only signal, text in
images, autoplaying media with sound.

### Form and UI patterns (reference: KERN UX-Standard, not a dependency)

Borrow the patterns, not the code or the look:
- Visible label for every field; never placeholder as label. One column.
- Mark optional fields "(optional)" instead of starring required ones.
- Hint text linked with `aria-describedby`; correct `type`, `inputmode`
  and `autocomplete` (name, email, tel).
- On error: error summary at the top (heading, focus moves there, links to
  the fields) plus the message at each field; keep all entered values.
- Validation on submit, not while typing. Server-side validation in the
  Worker is the truth; without JavaScript the Worker returns the form page
  with the same summary.
- Success page or message that says what happens next and when.
- Buttons say what they do ("Anfrage senden"), links say where they go.
- Plain language in all microcopy; short sentences; no jargon.

## Editorial work (ADR 0006)

- Two separate roles. Authors (artists, business owners) write and publish
  texts; development builds and maintains the site. Neither needs the other
  for their daily work.
- Authors write with any AI tool they like. Their style profile lives in a
  private repo per site, `homegrown-web/<site>-editorial` (plain Markdown,
  tool-agnostic): `voice.md` (tone, audiences, terms, no-gos, banned AI
  phrases, facts that must not be invented) and `examples/` (texts that
  worked). Authors edit it in the GitHub web editor or ask for changes; in
  Claude they attach it to a project of their own account.
- No personal data in the editorial repo (no subscriber lists, contacts,
  fees).
- Publishing without a CMS (Ensemble, static sites; ADR 0008): authors send
  their texts, development enters them verbatim through a PR into `dev`.
- Publishing with a CMS (Julia): authors enter texts in Sveltia (`/admin/`).
  Content-only commits pass the content guard and CI (schema, a11y, links)
  and are promoted to `main` automatically once `AUTO_PROMOTE_CONTENT=true`
  for the site. Editor team, content guard and content promotion exist only
  on such sites. A failing check notifies development, not the author.
- Blog: optional collection `blog` per locale, added per site when needed.
- Not now: prompt libraries, skill marketplace, newsletter, automatic
  posting to Instagram.

## Design workflow (Claude Design ↔ Claude Code)

- Claude Design runs in the Claude app (web, desktop, mobile): designs and
  design systems are artifacts on the owner's account, private until the
  owner shares them.
- Source of truth: tokens and components in the repo. Claude Design works
  from a copy, the Design System artifact "Schwäbisches Salonensemble" in
  the owner's Claude account (#145): colour tokens with their usage notes
  (the comment above each colour in `site/src/styles/tokens.css`), fonts,
  the type styles and layout values observed in the components, photos,
  and per component a guide with screenshots at 390 and 1280 px. A change
  made only in the artifact does not reach the site.
- The artifact records the commit it was built from (`lastChange.via` in
  its `design-system.json`, `meta.ref` in its `tokens.json`); the repo does
  not, so nothing here goes stale.
- The artifact is refreshed only right before a new design starts, and only
  if tokens, shared components, fonts or photos changed since that commit
  (`git log <commit>..origin/dev -- site/src/styles site/src/components
  site/src/assets site/astro.config.ts`; the font tokens are defined in
  `astro.config.ts`). Between designs it may lag behind; that does no harm.
  The refresh is done by hand with the prompt below; a generator of our own
  was weighed and dropped (#146): it would cost more to maintain than the
  rare refresh.
- The design canvas in Claude Design holds a page "Aktuell", the home page
  rebuilt from the code (Claude Design reads the repository) right before a
  new design starts, with the Design System attached, and one page per
  feature, named like its issue (`190-termine`). A feature page is deleted
  once its `/design-build` PR is merged or `/handoff` has stored the design
  in the repo; there is no archive on
  the canvas: old designs on it are mistaken for current ones. Rejected
  variants are recorded in one sentence in the issue or `HANDOFF.md`.
- The code has font-family tokens (`--font-display`, `--font-body`) but no
  font-size or spacing tokens; the artifact names the observed sizes and
  layout values for reference only. Those names do not exist in code.
- Claude Design is optional. Small adjustments (text, images, spacing or
  colour within tokens, variants of existing components, bug fixes) go
  straight from `/po` to `/architect`, with a screenshot or sketch in the
  issue if useful.
- New page, section, component, layout or token: label `needs-design` →
  design in Claude Design, starting from the Design System artifact →
  `/design-build <issue>` with the artifact's link in the session (ADR 0011).
  Its one PR holds the code and, in `design/<site>/<issue>-<slug>/`,
  screenshots of the final version and a short `HANDOFF.md`. The link itself
  never goes into the repo, an issue or a PR.
- Larger designs (ADR, core API, built later or by someone else): Export →
  "Hand off to Claude Code" → `/handoff` stores the bundle in the same
  folder → `/architect`. There, versions stay side by side (`v2/`, …).
- Designs are input only, never copied into `site/`. All of `design/**` is
  `LicenseRef-AllRightsReserved`.
- Site owners (artists, clients) review designs in Claude Design via a
  share link, not on GitHub.
- A site without a design yet (Julia Werner) starts the other way round:
  briefing, two or three directions in Claude Design, the owner chooses by
  share link, and only then a Design System artifact for that site.

### Refreshing the Design System artifact

Run in a Claude Code session on `origin/dev` (the steps the owner tested on
21 Dec 2026):

1. Read `lastChange.via` in the artifact's `project/design-system.json`
   and list the changes since that commit (command above). None: stop.
2. `pnpm build`.
3. `tokens.json`: colours from `site/src/styles/tokens.css` (name without
   `--`, value exactly, usage = the comment above), fonts and weights from
   `astro.config.ts` and the build; keep its structure and keys. Rewrite the
   artifact's `project/tokens.css` to match (keep line 1). `meta.ref` = short commit.
4. Fonts: the source files of changed fonts (Fontsource packages) to
   `project/fonts/`.
5. Screenshots at 390 and 1280 px from `astro preview` for every changed
   component, states included; upload them, point the previews and the
   index records at the new uploads, correct the guides.
6. Publish only changed files. Delete nothing, uploads included, without
   asking the owner; list what is stale.
7. Last: read `design-system.json` again, set `lastChange` (`via`
   `Claude Code · homegrown-web/schwaebisches-salonensemble@<commit>`),
   keep every other key, publish it.
8. Report commit, changed files and open points. Never put the artifact's
   link in the repo, an issue or a PR.

## Content rules

- Form chips are real radio inputs, or checkboxes where several can be chosen
  (music style); an optional radio group has a neutral choice, because a radio
  cannot be unchecked (#170). The form works without JavaScript.
  "Hochzeit anfragen" etc. preselect the occasion via URL parameter: each
  occasion card links to `/?anlass=<slug>#anfrage`, the slug comes from the
  `occasions` entry (`[a-z0-9-]`, unique). The last card links to
  `sonstiges` (`otherOccasion` in `site/worker/enquiry-options.ts`), whose text
  field the endpoint ignores for any other occasion. The parameter name is German
  because URLs follow the locale; a second locale needs its own name.
- Person has an optional `website` field (two members link to own sites).
- Eight members; Achim Thanner (drums) and Lena Thanner (violin) are new. The
  design still says "2–6 Musiker:innen" and the line-up choice ends at
  "Sextett" — ask before changing either.
- Items marked `*` in the design are unconfirmed. Keep the marker.

## Redirects (301)

Only so that old links and search results keep working; no old content moves.

| Old | New |
|---|---|
| `/das-ensemble/` | `/#ensemble` |
| `/repertoire/` | `/#hoeren` |
| `/galerie/` | `/#referenzen` |
| `/kontakt/` | `/#anfrage` |
| `/impressum/datenschutz/` | `/datenschutz/` |

`/impressum/` keeps its path.

The rules live in `site/public/_redirects` (each path with and without the
trailing slash); Cloudflare Workers Static Assets apply them before assets and
the Worker, except under `/api/*` (`run_worker_first`), where
the Worker runs first and no redirect rule applies.

## Playwright and CI conventions

- Browser jobs run in `mcr.microsoft.com/playwright:v<version>-noble` (user
  1001). Never `playwright install --with-deps` in CI: it hangs on package
  downloads. `@playwright/test` is pinned exactly (no `^`) to the image tag;
  Renovate updates both in one PR. The image gets no Docker updates (MCR
  gives no release dates, so `minimumReleaseAge` cannot hold it): a regex
  custom manager reads its tag as npm `@playwright/test`, so both get the
  same version and release age (#124). `scripts/playwright-image-sync.test.ts`
  fails when they differ.
- No `gh` CLI inside that container: GitHub API calls there use
  `actions/github-script`.
- A job whose `needs` chain contains a job that can be skipped by design
  states its condition as `!cancelled() && needs.<job>.result == 'success'`
  (plus its own guards). A bare `if` gets GitHub's implicit `success()`,
  which is false as soon as any earlier job in the chain was skipped (#112).
- Projects (ADR 0009): `chromium`, and in CI also `webkit` (Safari on
  iPhone and macOS matters for this audience; locally `PW_WEBKIT=1`). They
  name the engine only. Each browser test declares its viewport with a
  preset from `site/e2e/support/viewport.ts` (`mobile` 390×844 with touch,
  `desktop` 1280×800) and imports `test` from `site/e2e/support/test.ts`,
  whose fixture fails a test without one; ESLint enforces the import.
  Files checks (`*-dist`, `*-source`) run once in `chromium`; structure
  checks carry `@structure` and run once, in Chromium at `mobile` (or at the
  one other width the test checks); rendering checks run in both engines.
- In CI: `forbidOnly`, 1 retry, 2 workers, reporters `github` + `html`
  (report uploaded only on failure, kept 7 days). `trace: 'on-first-retry'`:
  a flaky test leaves a trace in the report, a green run costs nothing.
- Deployed checks: with `BASE_URL` set, only the projects `deployed` (dev
  site, Access headers) and `smoke` (production) exist. Both run the
  read-only specs in `site/e2e/smoke/`; `deployed` also runs
  `site/e2e/deployed/`. CI calls `pnpm test:deployed` / `pnpm test:smoke`,
  which fail when no spec matches, so `dev-verified` is never set by an
  empty run. `smoke/security.spec.ts` checks the security headers and
  `security.txt` (#201); redirect checks join them in phase 3.
- `serviceWorkers: 'block'` in the Playwright config, so a future service
  worker can never serve tests a cached page.
- Deploy jobs write URL, commit and Worker version ID to the run page
  (`$GITHUB_STEP_SUMMARY`). `webServer` builds and
  runs `astro preview --ignore-lock` (without the flag Astro 7 backgrounds the
  server when it detects a coding agent); `reuseExistingServer` only locally.
- Screenshots for review: on PRs that touch `site/` or `packages/core/`,
  the e2e job captures every built page at 390 and 1280 px as JPEG
  (`site/scripts/screenshots.mjs`) and uploads the artifact `screenshots`,
  kept 14 days. The job `screenshots-comment` links it in one PR comment,
  which later runs update in place (#180); a run whose commit is no longer
  the PR head leaves it unchanged. It always links the current run's
  screenshots and notes when `site/` and `packages/core/` have not changed
  since the screenshots linked before (compared in the job: `changes` sees
  the whole PR); a run without screenshots keeps the last link. The link downloads a zip
  (GitHub login). PRs from forks get no comment: their token cannot write.
- Every job has `timeout-minutes`. Coverage summary goes to the run page
  (`$GITHUB_STEP_SUMMARY`).
- No test sharding while the repo is private: each extra job costs setup
  minutes from the monthly Actions budget.
- No custom password protection in the Worker: the dev site uses Cloudflare
  Access. `preview_urls: false` so old versions never get public URLs.

## Security details

- Cloudflare token and account ID in GitHub Environments `dev` and
  `production`; Access service token in `dev`; on sites with a
  CMS, the OAuth secret as a Worker secret. The enquiry recipient and
  sender (`ENQUIRY_TO`, `ENQUIRY_FROM`) are Worker secrets per environment, so
  no address is in git; the `send_email` binding has no fixed destination and
  can only reach addresses verified in the account's Email Routing.
- Python tools in CI pinned as `pipx run --spec <pkg>==<version>`; Renovate
  updates them through a regex manager (PyPI, same three-day release age).
- Actions pinned to SHAs; `permissions: {}` at workflow level;
  `persist-credentials: false`; no `pull_request_target`.
- `_headers`: CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`,
  `Permissions-Policy`, `frame-ancestors 'none'`; `X-Robots-Tag: noindex` for
  every `*.workers.dev` host. The later `dev.` custom domain needs its own rule
  (#88). Written into `dist` after each build by `site/src/build/headers.ts`
  (#201). Cloudflare does not apply it to Worker responses (`/api/*`).
- Form (`/api/enquiry`, schema and handler in `site/src/enquiry/` until the phase-5 move to the core): body at
  most 16 KiB (413, checked before parsing); 5 requests per 60 s per client IP
  (`ratelimits` binding, 429); honeypot field `homepage` and a minimum fill
  time of 3 s when the form sent the `started` stamp (both answer like a
  success and send nothing); field limits in `ENQUIRY_LIMITS`; one send
  attempt, never retried; validated `Reply-To` (none for a phone number,
  #190), complete dates before today (Europe/Berlin) rejected, input only in the mail body,
  no logging of form contents. OAuth (sites with a CMS): `state` check, own-domain
  callback.
- `/.well-known/security.txt` (`site/public/.well-known/`): contact is GitHub's
  private vulnerability reporting. Renew `Expires` every year, always less than
  a year ahead. In the last 30 days the smoke check fails: the weekly
  `live-check` opens an issue, and `dev-verified` stays unset until the renewal.
- The CSP allows only what the site needs; a new embed, script host or inline
  `data:` image needs a change in `headers.ts`. Reasons for its looser parts:
  - Inline scripts by hash, computed from the built HTML: the one of
    `CollapsibleCards.astro` (#184) and the ones Astro inlines.
    The JSON-LD block on the home page is data that never runs (#200); it is
    hashed along with them but does not need it.
  - `frame-src https://www.youtube-nocookie.com` for the video in `#hoeren`
    (#49), `media-src 'self'` for the recordings.
  - `style-src 'unsafe-inline'`: the references photos set their focal point
    with `style="object-position: …"` (#51), and tokens and font faces are
    inlined.
- `Referrer-Policy` must send the origin cross-origin
  (`strict-origin-when-cross-origin`, YouTube's recommendation; not
  `no-referrer` or `same-origin`): YouTube's embedded player refuses to play
  without the `Referer` header (#71).
- HSTS: one year, this host only. `includeSubDomains` and `preload` would bind
  other subdomains and are hard to undo.

## Quality gates (CI, required check `ci-ok`)

`astro check`, lint, typecheck, unit tests + diff-cover (≥ 90 % changed lines
in core, ≥ 80 % in the Worker), Worker contract tests, mutation tests on
changed core files (non-blocking at first), build with size budget (mobile LCP
< 2.5 s, ≤ 30 KiB JS in total), rejects images over 5 MiB and any `.wav`/video file,
Playwright, axe (`test:a11y`, WCAG 2.2 AA, see Accessibility), link check, release-source check, workflow lint (actionlint, zizmor) on PRs
that touch `.github/**`, test lock on PRs into `dev`
(`scripts/check-test-lock.mjs`: no change to an existing test file after the
`test(...)` commit without a `Test-Change-Approved: <link>` trailer, the
link being a dispute or, for an older test the issue names, the issue (ADR
0010; an issue link never covers files the `test(...)` commit added or
changed, #125); changed
guardrails are listed as warnings in the run summary). Job `compliance`:
`reuse lint`, dependency licences against the allow-list, gitleaks over the
full history. Deploy jobs run only when the repo variable
`DEPLOYS_ENABLED=true` (stage B, public repo).

## Never commit

WAV or video files, original photos above 2400 px, the 26 MB Claude Design
bundle, dark design variants, screenshots or sketches from the export,
Claude Design's runtime (`support.js` or any file generated from
`dc-runtime`), `.env` or `.dev.vars` files.
