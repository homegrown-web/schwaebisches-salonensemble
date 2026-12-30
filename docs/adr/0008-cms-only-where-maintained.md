# ADR 0008: A CMS only where editors maintain content

Status: accepted, 2026-12-14; point 5 superseded by ADR 0012: the CMS parts,
content guard and promotion included, are built in Julia's repository

## Context

The plan built a CMS for every site: Sveltia at `/admin/`, a GitHub OAuth
login in the site Worker, an editor team `redaktion` with a bypass on `dev`,
a content guard for direct pushes to `dev` and automatic promotion of
content-only changes (ADR 0001, ADR 0004, ADR 0006). For the Ensemble this
was part of phase 3.

The owner described how each site is actually maintained (#34):

- **Ensemble:** created once, then finished. The texts do not change and
  there are no events to maintain.
- **Julia Werner:** events change weekly; repertoire and gallery are adapted
  again and again; occasionally the design changes or new pages are added.
  Julia uses the free Claude plan, which helps her draft and format but cannot
  write into the repository.
- **Farm** (if it comes at all) and a possible **CV page:** static.

A CMS costs work and attack surface: an OAuth app and secret, write access
for editor accounts, a ruleset bypass, two workflows, and the instructions
and training that go with them. That only pays off where someone edits
content regularly.

## Decision

1. A CMS is built per site, and only where editors maintain content
   regularly.
2. **Ensemble:** no CMS. Authors send their texts; development enters them
   verbatim through a pull request into `dev`. ADR 0006 still holds: the
   texts belong to the authors, development does not write or rewrite them.
3. **Julia Werner:** Sveltia CMS for events, repertoire, gallery and her
   texts. One interface for everything she changes, usable on a phone. Design
   changes and new pages go through development as before.
4. **Static sites (farm, CV):** built from the template without a CMS, and
   without a Worker if the site has no form.
5. The CMS scaffold (Sveltia config generated from the Zod schemas, the
   OAuth route) moves into the core only when Julia's site needs it, in
   phase 5 or 6 (ADR 0004: abstract only at two real cases). Until then the
   parts that exist in this repo are listed below and removed in follow-up
   issues.

## Consequences

- Phase 3 of the Ensemble shrinks: no OAuth app, no editor accounts, no
  editor team, no editor handbook, no training. The CMS items move to
  phase 6 (Julia).
- The Ensemble's Worker serves only `/api/*` once the enquiry form exists.
- `dev` and `main` (ADR 0001) stay: `dev` is still the acceptance stage for
  every change. On a site without a CMS nothing pushes to `dev` directly, so
  the content guard and content promotion have no job there. They are needed
  again for Julia and belong in the CI template, not in every site.
- A text change on the Ensemble site needs development: a small PR
  (`/small`). This is acceptable because it happens rarely.
- The editorial repo with the style profile (ADR 0006) is independent of the
  CMS. Whether the Ensemble needs one is decided by its authors, not here.
- Snapshot tests for the generated Sveltia config (CLAUDE.md) apply only
  where that config exists.

## Alternatives considered

- **A CMS for every site:** uniform, but maintenance and attack surface
  (OAuth, editor write access) for sites whose content does not change.
- **A calendar (ICS) as the source of Julia's events:** she could keep
  maintaining events in a calendar app. It covers only events; repertoire,
  gallery and texts would still need a CMS, so she would have two places to
  maintain. It stays an option if maintaining events in the CMS proves too
  cumbersome.
- **Julia editing in the GitHub web UI:** no extra tooling, but front matter
  and YAML are easy to break, there is no image upload with conversion, and
  it is hard to use on a phone.

## Inventory: parts of this repository that exist only for the CMS

"Remove" means remove from the Ensemble repository in a follow-up issue.
"Keep for template/core" means it is needed again for Julia; it is either
left in place (documentation) or moves into the template or core later.

| Part | Where | Action |
| --- | --- | --- |
| Automatic content promotion | `.github/workflows/promote-content.yml`; job `promote-content` in `.github/workflows/ci.yml`; comment in `.github/workflows/deploy-prod.yml` | Remove; keep for template/core (CI template for sites with a CMS) |
| Content guard for direct pushes to `dev` | job `content-guard` in `.github/workflows/ci.yml`, and its entry in the `needs` of `ci-ok` | Remove; keep for template/core |
| OAuth route in the Worker | `/oauth/` in `WORKER_PREFIXES` and the doc comment in `site/worker/index.ts`; `/oauth/*` in `run_worker_first` in `site/wrangler.jsonc` | Remove |
| OAuth route in the template | `/oauth/*` in `run_worker_first` in `docs/templates/wrangler.jsonc` | Keep for template/core, marked as needed only with a CMS |
| Redirect note | comment on `/oauth/*` in `site/public/_redirects`; same note in `docs/reference.md` (Redirects) | Remove |
| Worker tests for `/oauth/` | `site/worker/index.test.ts`, `site/worker/index.worker.test.ts`, `site/wrangler.test.ts` | Remove the `/oauth/` cases; these are locked tests, changed only with `Test-Change-Approved` |
| Setup: editor team and ruleset bypass | `docs/einrichtung.md`: stage B step 4 (bypass `redaktion` on `dev`) and step 9 (team `redaktion`) | Remove for the Ensemble; keep for template/core as a step for sites with a CMS |
| Setup: `AUTO_PROMOTE_CONTENT` | `docs/einrichtung.md`, stage B step 6 | Remove for the Ensemble; keep for template/core |
| Setup: editorial repo | `docs/einrichtung.md`, "Redaktion" steps 1, 2 and 4 | Keep: the style profile does not depend on the CMS (ADR 0006) |
| Setup: team `redaktion` for authors | `docs/einrichtung.md`, "Redaktion" step 3 | Remove for the Ensemble (no team without a CMS); keep for template/core |
| Setup: "CMS" before phase 3 | `docs/einrichtung.md`, introduction ("Spätestens vor Phase 3 (CMS, …)") | Remove |
| README | `README.md`, the CMS sentences in the introduction and in the workflow section | Remove |
| Sveltia snapshot rule | `CLAUDE.md` (Hard rules), `.claude/rules/testing.md`, `.claude/agents/tester.md` | Keep for template/core; reword to "where a site has a CMS" when the Ensemble parts are removed |
| "Change through the CMS" | `.claude/rules/testing.md`, rule on editorial content | Reword: content changes through the authors (CMS or PR) |
| Test comments naming the CMS as the way texts change | `site/src/schemas/hero.test.ts`, `site/e2e/hero.spec.ts`, `site/tests/content.ts`, `site/tests/content.test.ts` | Reword to "the authors"; locked tests, changed only with `Test-Change-Approved` |
| PO interview questions about editors | `.claude/skills/po/SKILL.md` | Keep: they apply to Julia; the answer "no CMS" is valid |
| CMS in earlier ADRs | ADR 0001 (CMS writes to `dev`, content guard, promotion), ADR 0004 (editor login per site) | Keep: they hold for sites with a CMS; this ADR scopes them |
