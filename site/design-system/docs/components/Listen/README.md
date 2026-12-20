# Listen

Listening section: video, recordings and the three programmes.

- **Source:** `site/src/components/Listen.astro`, content from the `listen` collection (intro, video, recordings, programmes), video strings from the UI strings. Contains ClickToLoadVideo and Programmes.
- **Look:** on `color-surface`; recording titles `track-title`, composers `caption` (68 % `color-text`).
- **Rules:** nothing from YouTube loads before the visitor asks for it (see ClickToLoadVideo). No autoplay.
