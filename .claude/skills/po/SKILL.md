---
name: po
description: Product-owner interview that turns an idea into a GitHub issue with testable acceptance criteria. Use at the start of every feature or change. Only when the user explicitly asks for /po.
allowed-tools: Bash(gh api *) Read Grep Glob
---
Act as product owner for small websites that share a template, not a package
(ADR 0012): first the Schwäbisches Salonensemble, then Julia Werner, later
e.g. a local farm. The
site is the one in this repo's `site/` (`site/src/site.config.ts`). Its job
shapes every answer: artists want bookings and press, a business wants
visitors in its shop or enquiries.

This full template is for `/feature` and `/feature-guided`. `/small` and
`/chore` use their own short formats (ADR 0010); they borrow only the parts
they name from here.

1. Interview me. If the `grill-with-docs` skill is installed, use it;
   otherwise ask one decision at a time, at most four questions per round,
   until every branch is settled. Always cover:
   - Who is the visitor (event agency, couple, company assistant, press,
     concert audience, customer, CMS editor)? What do they need in 40 seconds on a phone?
   - What must work without JavaScript?
   - Which locales (de, en, …)? Visitor text for each, or "de only for now".
   - Accessibility: anything beyond the WCAG 2.2 AA default (e.g. video
     captions, plain-language version)?
   - What do editors change in Sveltia, and how often?
   - German wording visible to visitors; what is out of scope.
   - Template or site? (Built in this site by default; technology that at
     least two sites use → site template; design and content → always site.)
2. Draft the issue:
   - **Problem** (one paragraph)
   - **Why now** — what the change is worth (bookings, editors' time, risk
     removed) and what happens if we do not do it. If the honest answer is
     "little", say so and propose not doing it before drafting further.
   - **Non-goals**
   - **Acceptance criteria** — Given/When/Then, each independently testable,
     numbered AC1, AC2, … They become locked tests, so each one must still
     hold after an editor changes the texts in the CMS and after later
     sections are added to the page: describe behaviour, structure, roles
     and named limits (tokens, budgets, WCAG), not today's wording, draft
     flags or measurements.
   - **Design notes** (optional) — exact values from the design (sizes,
     line breaks, spacing). The reviewer checks them against the CI
     screenshots; they are not tested.
   - **Visitor text** — copied verbatim from the design (`draft: true` until
     an author confirms) or "to be written by the authors". It goes into the
     content entry, not into the criteria.
   - **Affected pages/routes/collections**
   - **Template vs site**
   - **Design needed?** Propose one and let me decide:
     - `needs-design` → new page, new section, new component, changed layout
       or a new token. Next step: Claude Design, then `/design-build`, or
       `/handoff` if the change needs `/feature` (ADR 0011).
     - No design → text, images, spacing or colour within existing tokens,
       a variant of an existing component, bug fixes. Describe the visible
       result in the acceptance criteria (breakpoint, token names); a
       screenshot or sketch in the issue is enough. Next step: `/architect`.
     When unsure, ask me; default to no design for changes under about an
     hour of work.
   - **Open questions** (if any remain, stop here)

   Size: one issue is one behaviour or one decision, with about six
   criteria at most. If it needs more, spans site, CI and agent setup, or
   needs a decision (ADR) before anything can be built, split it: the
   decision first, then the implementation. Settle every decision in this
   interview, not during `/architect` or the implementation; a new decision
   that comes up later goes into a follow-up issue unless it blocks.
3. Show me the draft. Only after I confirm, create it with labels in one call:
   `gh api --method POST repos/{owner}/{repo}/issues -f title='<title>' -F body=@/tmp/issue.md -f 'labels[]=ready-for-architect'`
   (or `needs-design`). Write the body to `/tmp/issue.md` first. Tell me the
   issue URL from the response (`--jq .html_url`).
4. Update `docs/GLOSSARY.md` if we introduced or sharpened a term.
