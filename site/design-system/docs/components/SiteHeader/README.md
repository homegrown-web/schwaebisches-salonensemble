# SiteHeader

Sticky header on every page: skip link, wordmark and jump links to the home page's sections.

- **Source:** `site/src/components/SiteHeader.astro`, labels from the UI strings (`site/src/i18n/ui.ts`). The caller passes the locale and the site name.
- **Parts:** skip link "Zum Inhalt springen" (visible on focus), wordmark in `header-wordmark`, nav links in `nav` (Anlässe & Preise, Hören, Referenzen, Ensemble) and the enquiry link "Anfragen" in `color-link`, uppercase. At 390 px only the wordmark and an outlined "Anfragen" remain.
- **Rules:** links are absolute (`/#anlaesse`) so they work from every page. Anchors stay clear of the header through one `scroll-padding-top: 6rem` on `html`; sections set no scroll margin. Focus ring: 2px `color-accent`, offset 3px.
