# ADR 0004: The core serves small websites, not only artists

Status: accepted, 2026-12-13; "core" now means the site template, and modules
are built in the first site that needs them (ADR 0012, point 3)

## Context

The same setup should later serve sites outside the arts, e.g. a local farm
that presses and sells rapeseed oil. Such sites add products, opening hours
and directions, often an editor without a GitHub account, sometimes the wish
to sell online, and an owner who cannot maintain the site themselves.

## Decision

1. The core stays content-neutral. Modules are optional per site; new ones
   for businesses: products, opening hours, directions with schema.org
   `LocalBusiness` and `Product`.
2. No checkout, payment, stock or customer accounts in the core. Selling is
   an enquiry form, or an external payment link or shop service embedded or
   linked from the site.
3. Editor login per site: Sveltia with a GitHub account, or Pages CMS with an
   email invite for editors who will not use GitHub.
4. Sites for third parties go live only with a written maintenance agreement
   (who updates, response time, cost or none, duration) and an exit path:
   content export, handover document, domain and Cloudflare account in the
   owner's name.
5. The GitHub organisation gets a neutral name instead of `kuenstlerseiten`
   (English, see ADR 0005).

## Consequences

- The core grows by a few modules, not by a shop.
- Pages CMS is a second CMS to support; hosted it is a processor under the
  GDPR, self-hosted it needs a database. Decide per site.
- Food sales online bring legal duties (mandatory food information before
  purchase, withdrawal rights, packaging registration). They stay with the
  owner and an external shop service, checked per case.
