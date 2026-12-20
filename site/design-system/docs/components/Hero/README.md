# Hero

Full-bleed photo with the wordmark, tagline, heading, lead and the main call to action.

- **Source:** `site/src/components/Hero.astro`, content from the `hero` collection (`site/src/content/hero/<locale>/hero.yaml`): image and alt text, tagline, heading, lead, action label and target.
- **Type:** wordmark `hero-wordmark` in `color-gold-on-photo`; tagline `tagline`, heading `hero-heading` and lead `lead` in `color-ivory`; action `button` on `color-action` with a typographic arrow (→).
- **Photo:** a dark scrim of `color-text` tints (code: color-mix up to 90 %) keeps text readable. Text on the photo is a manual contrast check, not a token pair.
- **Rules:** the action leads to the enquiry form; while it is in view the mobile enquiry bar stays hidden.
