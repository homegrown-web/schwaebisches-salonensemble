# 0012 — A site template with updates instead of a shared core package

- Status: accepted
- Date: 2026-12-30
- Supersedes: 0003, point 2 (core as git dependency), and 0008, point 5 (CMS
  scaffold in the core)
- Refines: 0002 (no mutation tests), 0004 (its scope and limits now hold for
  the template), 0005 (no package name, no i18n module in a core), 0007 (point
  10: the scan runs in the template repository), 0010 (mutation tests, see
  Consequences), 0011 (its "core" is the shared technology in the template)

## Context

The plan made `packages/core` a package of its own in phase 5
(`homegrown-web/core`, version 1.0), with this site and Julia Werner's site
as its users. Before starting, we checked what the two sites would really
share (30 Dec 2026):

- **Site code:** about 500 lines that already exist here: the guards for
  placeholders and drafts, the contrast helper, page metadata, the
  click-to-load video, the security headers, the provider details and the
  link helper. `packages/core` itself holds one type in 12 lines.
- **Not shared:** the enquiry form is the largest building block here, and the
  first design for Julia's site has none. Events, repertoire and the CMS are
  needed only there. ADR 0004's rule, abstract at the second real case, is not
  met for any of them.
- **Tooling:** about 2,500 lines of CI workflows, Renovate rules, Claude Code
  skills, agents, hooks and permissions, and check scripts. Nearly all of it
  is generic: three scripts name this repository, a few prompts and
  configuration files name the site.

So what the sites share is mostly the way they are built, and a package
cannot deliver that. A package would also cost a release workflow, built
tags, Changesets and a release for every fix, for 500 lines that rarely
change.

## Decision

There is no core package. New sites are generated from a template repository,
`homegrown-web/site-template`, and later changes to the template reach them as
pull requests.

1. **Tool:** [Copier](https://copier.readthedocs.io) (MIT). It records the
   template's version and the answers in `.copier-answers.yml` and merges
   later versions with `copier update`. It runs with `pipx`, pinned like the
   other Python tools, and is no dependency of a site.
2. **Two kinds of files:**
   - *Template files* keep getting updates: CI, Renovate rules, skills,
     agents, hooks, permissions, check scripts, the general rules and facts,
     the setup guide, the structure of the imprint and privacy pages, and the
     shared helpers listed above. They are changed in the template only, never
     in a site.
   - *Starting points* are created once and then belong to the site; updates
     leave them out: the Astro skeleton, tokens, `wrangler.jsonc`, site facts,
     and `[PLACEHOLDER]` texts with the provider tokens for the imprint and
     privacy pages. The legal wording itself is each site's own and never goes
     into the template (setup guide and legal pages: added 2026-12-31, owner's
     decision).

   General rules and site facts therefore live in separate files.
3. **What goes in:** only what at least two sites use. The enquiry form stays
   in this repository; events, repertoire and the CMS parts (#38) are built in
   Julia's repository, logic separate from styling, so that they can move
   later. Design, fonts, photos, texts and other content never go in.
4. **Updates:** the template gets version tags that cannot be moved.
   Renovate's `copier` manager opens the update as its own pull request, never
   automerged, because it can change guardrails. The template uses no Copier
   tasks, migrations or extensions, so generating or updating a site runs no
   code from it.
5. **Public and MIT**, with one branch, `main`: it deploys nothing, so it needs
   no `dev`. Changes go through a pull request with `ci-ok`, set by a workflow
   of its own: the sites' `ci.yml` accepts pull requests into `main` only from
   `dev` and checks the test lock only on `dev`.
6. **Editorial repositories** (ADR 0006) are not part of the template: they
   are private, have other writers and hold two things, `voice.md` and
   `examples/`. `docs/templates/voice.md` remains their starting point.
7. **Order:** template first, then Julia's repository generated from it as the
   real test. This site joins only after its go-live, so nothing is rebuilt
   while the domain moves. `packages/core` does not wait for that: its one
   type had one user, so it moved into `site/src/site.config.ts` and the
   folder is gone (#247).

## Consequences

- No package, no built tags, no Changesets, no visible change to this site
  before go-live. Julia's site does not have to wait for that go-live.
- A fix to a shared file is one change in the template and one update pull
  request per site.
- An update can conflict where a site changed a template file; the rule in
  point 2 keeps this rare.
- To try out in phase 5: whether the hosted Renovate app runs Copier for us,
  and how the three-day release age treats plain git tags. If it does not
  work, `copier update` is run by hand and the result goes into a pull
  request.
- Mutation tests (Stryker) go with `packages/core` (#247): they covered only
  that folder, where there was nothing to test. They can come back for the
  shared helpers if the template needs them.
- Planned for the core, never built and no longer planned: layout primitives,
  gallery with lightbox, `llms.txt`. A site that needs one gets it through an
  issue of its own.
- #62 (move building blocks to the core) no longer applies; #38 (CMS) moves to
  Julia's repository.

## Alternatives considered

- **Core package as planned:** the costs above, for little shared code. Worth
  another look when several sites share larger building blocks that change
  often.
- **Plain copy or a GitHub template repository:** simplest, but later fixes to
  CI, skills or hooks would have to be carried over by hand, and the sites
  would drift apart.
- **Claude Code plugin for skills, agents and hooks:** loads no `CLAUDE.md`
  and has no documented way to ship permission rules, renames the skills to
  `/<plugin>:<skill>`, and covers neither CI nor scripts.
- **Reusable workflows plus a Renovate preset plus copies:** several mechanisms
  where one is enough.
- **One repository for all sites:** GitHub grants write access per repository,
  and each site must be able to go to its owner.
