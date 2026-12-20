Design system of the website of the Schwäbisches Salonensemble, a salon orchestra from Stuttgart (salon music, dance music, jazz) booked for weddings, company events, private parties, galas and concerts. The site's one job: an event planner, couple or company assistant finds the right offer on a phone within 40 seconds and sends an enquiry.

The repository `homegrown-web/schwaebisches-salonensemble` is the source of this system. Tokens and components change in code first (an issue, then a pull request); this system is refreshed from the code afterwards. A token changed only here does not change the site. Drafts made here go to the code through a handoff, mapped to these tokens and components; their HTML is never copied.

## Content fundamentals

- All visitor text is German, the formal "Sie": „Sie bekommen einen konkreten Vorschlag für Besetzung, Programm und Honorar als Festpreis.“ An English version may follow under `/en/`; design for both lengths.
- Warm, concrete, unhurried; no superlatives or marketing filler. Short promises over claims: „Wir antworten persönlich, auch wenn der Termin schon belegt ist.“
- German typography: quotation marks „…“, the em dash with spaces (— ) for asides and list leaders, `·` as a separator („Stuttgart · Auftritte in ganz Süddeutschland“).
- Eyebrows, buttons and labels are uppercase through letter spacing styles (`eyebrow`, `button`, `label-caps`), never typed in capitals in the content.
- Facts marked `*` are not yet confirmed by the ensemble; keep the mark in drafts.
- Texts belong to the ensemble. Use the real copy from the component previews; never invent quotes, prices, dates or references. Missing text is a visible placeholder, not filler.
- No emoji.

## Visual foundations

**Colour.** Light only. `color-page` (white) and `color-surface` (warm ivory) alternate as section grounds; everything else sits on them. Text is `color-text`; secondary text is a tint of it (68 % on surface at least, to keep 4.5:1). `color-accent` (gold-brown) marks eyebrows, prices, step numbers and focus; `color-action` (deep red) is reserved for the main action, selected chips and errors; `color-link` for underlined links. `color-gold-on-photo` and `color-ivory` appear only on the hero photo and on `color-action`. Do not introduce new colours; if a draft needs one, say so: it becomes a token in code first.

**Type.** Two families: Playfair Display (`display`, a high-contrast transitional serif, always at the weight `font-weight-display` in code, never bold) for headings, quotes, names and values; Jost (`body`, geometric sans, 400 and 500) for text and UI. Sizes are rem, fluid in code with clamp(); the styles here give the size at 1280 px and the clamp in their note. Uppercase only with letter spacing (0.06–0.18em). Italic exists for both families and is rare.

**Layout.** Content width at most 1180px, centred. Section padding in code: clamp(44px, 6vw, 88px) top and bottom, clamp(20px, 4vw, 56px) left and right. Common gaps: 8, 10, 12, 14, 16, 18px. Running text at most 40–70ch. Cards sit in grids separated by 1px gaps that show a hairline of `color-text` at 12 %. These are observed values, not tokens.

**Borders, corners, shadows.** Borders, not shadows: 1px hairlines of `color-text` tints for dividers, `color-border` for form controls. Corners are square everywhere (no radius) except round member portraits. No shadows, no gradients except the hero scrim.

**Imagery.** Real photos of the ensemble at work (Photos group), full bleed in the hero and framed in references. No stock, no illustration, no icons as decoration.

**States.** Focus: 2px solid `color-accent`, offset 3px, on every interactive element. Selected chip: `color-action` fill with `color-ivory` text. Error: `color-action` border and a message in `color-action` under the field, plus a summary that links to each field. Colour is never the only signal of a state.

**Motion.** None beyond what the browser does; nothing moves by itself. Respect reduced motion.

## Accessibility

WCAG 2.2 AA on every page: text 4.5:1 (3:1 at 24px and larger), borders and focus rings 3:1. The pairs in the colour notes are checked in code. Everything works without JavaScript: the form posts to the server, chips are real radio inputs, the video falls back to a link. Every field has a visible label; never a placeholder as the label. Colour is never the only signal. No autoplay with sound.

## Iconography

No icon set and no logo. The name is set in type: the header and footer use Playfair Display, the hero uses Jost 500 uppercase in `color-gold-on-photo`. The only glyph is the typographic arrow → in the hero action.

## Not taken from code

- The code has font-family tokens (`--font-display`, `--font-body`, the same names as here) but no font-size, spacing or radius tokens: the type styles and layout values above are read from the components and named here for reference. Those names do not exist in code.
- Tints made with color-mix() (muted text, hairlines, scrim) are not tokens; their share of `color-text` is stated where it matters.
- Components are live previews generated from the built site by `/design-sync`: the real markup and stylesheet of one section, without scripts. They are Astro components, built only in the repo, so there is no component bundle to import.
- States that need JavaScript or an interaction (loaded video, inline confirmation, selected chips, errors, keyboard focus) and the English locale are not shown.
