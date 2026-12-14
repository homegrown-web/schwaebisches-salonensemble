# ADR 0006: Authors write, developers build

Status: accepted, 2026-12-13

## Context

Texts for the websites, Instagram and mails are written by the artists or
owners themselves, mostly with AI help. The developer must not become the
bottleneck for texts, and the style guidance used for AI writing should not
be public.

## Decision

1. Two roles: authors own all editorial content; development owns code,
   design system and UI microcopy. Claude Code does not write editorial
   content (see CLAUDE.md).
2. One private repo per site, `homegrown-web/<site>-editorial`, holding only the
   style profile (`voice.md`) and good examples. Plain Markdown, usable with
   any AI tool. Free on GitHub (no Actions).
3. Authors publish through the CMS; content-only changes are promoted to
   production automatically once the site's checks are stable.
   Where a site has a CMS and who gets one is decided in ADR 0008. The CMS,
   its OAuth route, the editor team, the content guard and content promotion
   apply only to sites with a CMS; sites without a CMS (the Ensemble)
   receive their texts from the authors, and development enters them
   verbatim through a PR.
4. Deferred: prompt libraries and skills, plugin marketplace, newsletter
   service, automated social-media posting.

## Consequences

- On sites with a CMS (ADR 0008), authors need a GitHub account (also for Sveltia) and two places: the CMS
  and, rarely, their style profile.
- Separate repos per site keep artists out of each other's profiles.
- Text quality depends on the profile; it should grow with real examples.
