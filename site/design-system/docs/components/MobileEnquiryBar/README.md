# MobileEnquiryBar

Bar fixed at the bottom of narrow screens with a link to the enquiry form.

- **Source:** `site/src/components/MobileEnquiryBar.astro`. Props: `label`, `href`.
- **Look:** on `color-surface` with a hairline; full-width link on `color-action`, `button` label in `color-ivory`.
- **Rules:** ships `hidden`; only the script shows it, so without JavaScript nothing covers content. It hides while the hero action, the enquiry section or the footer is in view, and then takes no focus. Narrow screens only.
