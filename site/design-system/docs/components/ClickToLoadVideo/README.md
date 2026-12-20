# ClickToLoadVideo

Two-click YouTube video: a still and a button; the player loads only after activation.

- **Source:** `site/src/components/ClickToLoadVideo.astro` (behaviour only; the caller styles it through `class`). Props: `videoId`, `title`, `poster`, `loadLabel` (must say that loading connects to YouTube), `fallbackLabel`.
- **States:** before loading (shown), loaded (iframe from youtube-nocookie.com takes focus), without JavaScript (a plain link to the video on YouTube).
- **Rules:** keep the two-click privacy pattern in every design; the button label names YouTube.
