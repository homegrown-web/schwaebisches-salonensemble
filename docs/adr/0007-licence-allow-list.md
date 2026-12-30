# ADR 0007: Licence allow-list from the Blue Oak list; vulnerabilities through Renovate

Status: accepted, 2026-12-14; "core" in point 10 now means the site template
(ADR 0012)

## Context

CI fails when a production dependency has a licence outside an allow-list
(ADR 0003, job `compliance`). That list was written during the initial setup
without a stated source, so nobody could say why a licence was on it or why
another was not (#26). The check covers what ships: the `dependencies` of each
workspace package, i.e. what ends up in `dist/` or in the Worker bundle
(`docs/reference.md`, Licensing). Today these are only the two Fontsource
font packages (OFL-1.1).

Nothing reported known vulnerabilities in dependencies already installed. A
nightly scan of our own was considered and rejected for now (see
Alternatives).

## Decision

1. **Source.** A software licence is allowed if the
   [Blue Oak Council permissive list](https://blueoakcouncil.org/list) rates it
   Bronze or better (Model, Gold, Silver, Bronze). The list is maintained by
   lawyers, rates each licence for permissiveness and legal quality, and is
   published as data (`@blueoak/list`). "Lead" means permissive but legally
   unclear or problematic (e.g. WTFPL), so it is not allowed.
2. **Data.** The list lives in `scripts/allowed-licenses.json`, with the
   Blue Oak list version it was checked against, the basis and rating of each
   entry, and the reviewed package exceptions. `scripts/check-licenses.mjs`
   reads it; every future licence check (dependency review in stage B, a
   scanner once point 10 applies) reads the same file. An SBOM (#27) is not
   generated for now; it comes back with point 10.
3. **Allowed today** (Blue Oak list 15.0.0):

   | Licence | Basis |
   |---|---|
   | BlueOak-1.0.0 | Blue Oak: Model |
   | MIT, ISC, BSD-2-Clause, Apache-2.0 | Blue Oak: Silver |
   | MIT-0, 0BSD, BSD-3-Clause, CC0-1.0 | Blue Oak: Bronze |
   | OFL-1.1 | Reason, see 4 |

   Only licences we have needed or expect are listed; another Bronze-or-better
   licence is added when a dependency needs it.
4. **OFL-1.1 (fonts only).** The Blue Oak list covers software licences, not
   font licences. The SIL Open Font License 1.1 is OSI-approved and allows
   bundling, embedding and serving the fonts with any software, commercial or
   not. Its conditions: the copyright notice and licence stay with the fonts,
   the fonts are not sold on their own, and a modified font must not use a
   Reserved Font Name. We serve the font files the Fontsource packages ship;
   modifying them beyond that needs a review of the Reserved Font Name clause.
   Fonts stay in the site, never in the core (ADR 0003).
5. **Excluded**, because the site and the core are distributed and must stay
   usable for any later site (ADR 0004):
   - strong and weak copyleft (GPL, AGPL, LGPL, MPL, EPL, CDDL): their
     source-offer and relicensing duties apply to code that ships;
   - non-commercial, "source-available" and ethical-use licences (CC-BY-NC,
     BUSL, SSPL, Hippocratic): not open source, and the ensemble is paid;
   - Creative Commons licences other than CC0 for code: not made for software;
   - Blue Oak "Lead", and missing, unknown or custom licences;
   - `Unlicense`, although rated Bronze: it rests on dedicating the work to
     the public domain, which German copyright does not allow, and unlike
     CC0 it has no fallback licence (owner decision, #26).
6. **Exceptions.** A package with a licence outside the list may pass only as
   an entry in `reviewed` with package name, reason and date, added in a pull
   request the owner approves. Adding a licence to the list works the same way
   and names its Blue Oak rating.
7. **Kept in sync automatically.** The Blue Oak list is a devDependency
   (`@blueoak/list`). `scripts/allowed-licenses.test.ts` fails if
   `blueOakListVersion` differs from the installed list or a rating differs
   from the list's tier. A Renovate update of the list therefore cannot merge
   until someone re-checks the ratings.
8. **Scope.** Development tools (`devDependencies`) are not checked: they are
   not distributed with the site. Their licences matter only if one is ever
   bundled, and then it must move to `dependencies` (reference, Licensing).
9. **Vulnerabilities.** Renovate opens security PRs from OSV data
   (`osvVulnerabilityAlerts`) and from GitHub's alerts, labelled `security`,
   outside the regular schedule and without Renovate's release-age wait.
   pnpm's own `minimumReleaseAge` (3 days, `pnpm-workspace.yaml`) still
   applies when Renovate updates the lockfile, so a fix younger than 3 days
   arrives up to 3 days late. We accept that: the site ships almost no
   third-party code, and the wait protects against compromised releases.
   For an urgent fix the owner adds the package to `minimumReleaseAgeExclude`
   by hand. Dependabot
   alerts are switched on by the owner (stage B, `docs/einrichtung.md`). In
   stage B, `actions/dependency-review-action` checks the dependencies each PR
   adds against the same list and known vulnerabilities.
10. **Own scheduled scan and SBOM: later.** Once more than one site consumes
    the core, or someone asks for an SBOM, one tool covers SBOM, vulnerability
    scan and licences, run weekly in the core repository. `pnpm sbom` can
    generate CycloneDX or SPDX without a new dependency (#27).

## Consequences

- Every licence on the list can be traced to a public source or a written
  reason; a reviewer can check a proposed addition against the Blue Oak list.
- Vulnerability fixes arrive as ordinary PRs through CI; nothing new to
  maintain.
- Licence data comes from each package's declared `license` field; files
  copied into a package under another licence are not detected. Acceptable
  for the few packages that ship.
- The list must be revisited when the Blue Oak list changes; the version in
  the JSON file makes that visible.

## Alternatives considered

- **Own nightly scan (OSV-Scanner) for licences and vulnerabilities.**
  Licences change only through PRs, which are already checked; for
  vulnerabilities Renovate gives the same signal and a fix PR. The scan would
  cost Actions minutes in stage A ($12 a month cap) and attention for findings
  in build tools that do not ship.
- **`actions/dependency-review-action` now.** Needs a public repository or
  GitHub Advanced Security; the repo is private until stage B. Planned for
  stage B.
- **A list of our own without a source.** What we had; not verifiable.
- **OSI-approved as the criterion.** Includes copyleft licences we do not
  want in what ships, so it would need its own exclusion list anyway.
