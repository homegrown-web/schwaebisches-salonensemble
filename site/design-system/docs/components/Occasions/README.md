# Occasions

Five occasion cards with description, price and a link that opens the enquiry with the occasion preselected.

- **Source:** `site/src/components/Occasions.astro`, content from the `occasions` collection, term labels from the UI strings.
- **Look:** eyebrow `eyebrow` in `color-accent`, heading `section-heading` (up to 2.875rem here), cards on `color-page` in a grid of 1px gaps (`minmax(min(100%, 300px), 1fr)`, max width 1180px), card title `card-title`, description `text`, terms `small`, prices in `color-accent`.
- **Rules:** each card links to `/?anlass=<slug>#anfrage`; the slug comes from the entry (`[a-z0-9-]`, unique). Footnotes marked `*` stay until the ensemble confirms the fact.
