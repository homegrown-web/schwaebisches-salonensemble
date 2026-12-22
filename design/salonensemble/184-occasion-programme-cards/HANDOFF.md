# Handoff: occasion and programme cards, checklist, three texts (#184)

- **Claude Design project:** "Schwäbisches Salonensemble", pages `anlass-buttons`
  and `programm-mischung`; checklist and texts from the page `Aktuell`
- **Exported:** 22 Dec 2026, read straight from the canvas (no export ZIP); the
  design files are unchanged
- **Based on:** the home page at `dev@9a450ee` and the Design System artifact built
  from `dev@0cc7c4b`
- **Left out:** Claude Design's runtime (`support.js`, #150); the canvas index
  (`canvas.json`: it covers other pages and links to a private artifact); the
  canvas's copy of the Design System (`ds/`: tokens and fonts come from this
  repo). The `.dc.html` files therefore do not render on their own; `reference/`
  shows them. The one picture they load (`/_blob/2bea…`) is
  `site/src/assets/hero/hero-3.jpeg`, the video poster of today.

Scope: the sections `#anlaesse` and `#hoeren`, the checklist grid in `#rahmen`, and
three texts. Everything else stays as it is.

## Screens

| File | Width | State | Picture in `reference/` |
|---|---|---|---|
| `Anlaesse.dc.html` | 1440 | all cards complete | `occasions-desktop.png` |
| `AnlaesseHandy.dc.html` | 390 | first card open | `occasions-phone.png` |
| the same | 390 | all cards open, taken from the prototype | `occasions-phone-all-open.png` |
| `Programme.dc.html` | 1440 | whole listening section | `listen-desktop.jpg` |
| `ProgrammeHandy.dc.html` | 390 | first programme open | `listen-phone.png` |
| the same | 390 | all programmes open, taken from the prototype | `listen-phone-all-open.png` |
| no file (page `Aktuell`) | 1440 | checklist with three columns and the new texts | `checklist-desktop.png` |

The phone files only import the desktop file of the same section.

## What changes

1. **Occasion links become buttons** at every width: bordered, not filled, so the
   filled red action stays with the hero and the form.
2. **Occasion cards collapse on phones.** The whole heading row (kind and title)
   is the button, with a chevron. The first card starts open; several can be open at
   once. "Ihr Anlass" is always complete.
3. **Programmes collapse on phones** in the same way; the first one starts open.
4. **Fourth programme card "Ihre Mischung"** on `--color-surface`: an example evening
   and a button to the form. Always complete. The grid is one or two columns.
5. **Listening section:** the video takes the full content width; the recordings
   follow below it, three in a row where they fit, otherwise stacked.
6. **Checklist:** at most three columns, so six facts fill complete rows.
7. **Three texts** (below).

## Values not in the site's tokens

Colours and fonts: none new. All colours are existing tokens or tints of
`--color-text` the site already uses. **No new token is proposed.**

Layout values that are new here (the code has no spacing tokens):

| Value | Where |
|---|---|
| 52px high, 22px side padding, 16px text, 10px gap before the arrow, 1px `--color-accent` border | card button |
| Border and text in `--color-action` | card button, hover |
| Heading row at least 44px high, 16px gap to the chevron | collapsible cards |
| 20px chevron, 1.5px stroke, `--color-accent`, turned by 180° when open, no animation | collapsible cards |
| 6px between kind and title | occasion card, collapsed heading |
| 21px, line height 1.25 | programme title in the collapsible heading |
| 24px between video and recordings, 14px between recordings | listening section |
| Programme grid: two columns from 640px content width, otherwise one | listening section |
| Recordings: three columns from 880px content width, otherwise one | listening section |
| Smallest cell width 300px (today 240px) | checklist grid, `Frame.astro` |

## Components

Reused, extended: `Occasions`, `Programmes`, `Listen`, `Frame` (one value).

New: a collapsible card heading, used by occasions and programmes: a real
`<button>` inside the heading with `aria-expanded`, the icon `aria-hidden`.
The card button has the look of the existing link "Besetzung anfragen" in
`Ensemble.astro` (border, 52px, 22px), without its capitals.

## Visitor-facing text (German, copied exactly)

New or changed; all of it is a draft until an author approves:

- Programme card: title `Ihre Mischung`, text `Sie müssen sich nicht für ein Programm entscheiden. Wir verteilen die Stile über Ihren Abend, zum Beispiel so:`
- Its rows: `Empfang` – `Salonmusik`, `Dinner` – `Jazz & Latin`, `Nach dem Essen` – `Tanzmusik`
- Its button: `Mischung anfragen`
- Checklist, Honorar: `Ab 900 € (Duo), Sextett ab 2.700 €, je nach Besetzung, Dauer und Anlass. Alle Musiker:innen sind selbstständig und stellen ihr Honorar einzeln in Rechnung.`
- Step 3, Bestätigung: `Termin, Besetzung und Honorar werden schriftlich vereinbart; bis vier Wochen vorher kostenfrei stornierbar.`
- Ensemble, Philipp Nicklaus: `Klavier und Gesang`

Unchanged: every other text in these sections, the heading "Drei Programme, nach
Ihrem Ablauf gemischt" included.

**Where the design files differ from today's site without a decision, the site wins:**
composers, closing lines and the footnote are drawn at 68 % of `--color-text` (site: 64 %),
and line-up and duration as a plain paragraph (site: a `<dl>` with visually hidden
terms, #157). Keep the site's tints and markup.

## Accessibility

- Targets: card buttons are 52px high; collapsible heading rows at least 44px, over
  the full content width of the card (inside its padding).
- Tried in the prototype: the keyboard opens and closes a card (Enter), and
  `aria-expanded` follows.
- Focus: the site's ring (2px `--color-accent`, offset 3px).

## Open points for `/architect`

1. **Without JavaScript** every card is open at every width (AC4). The design files
   need a script for the collapsed state, so the collapsed look must only
   apply once the script runs, without a visible jump.
2. **One breakpoint:** the issue says 700px (as `SiteHeader`). The design switches the
   occasions at 700px and the programmes at 690px section width, while the
   programme grid gets its second column at 640px content width. Proposal: collapse up to
   700px for both, second programme column above that.
3. **`aria-controls`** is not set in the design files; decide whether it is needed.
4. **Preselection:** in the design files all buttons lead to `#anfrage`. The example
   cards keep `?anlass=<slug>`, "Ihr Anlass" gets `sonstiges` with #170, and
   "Mischung anfragen" preselects nothing.
5. **Example evening:** its style names repeat the programme titles. Decide whether the
   entry refers to them or holds plain text.
6. **`listen` schema:** a new, separate entry for the extra card, not a fourth programme
   (other fields, no list of works).
7. **Client JS:** new, small; the PR has to state the reason.
8. **Not designed:** the opened state remembered between visits; the English locale.

## Decisions (22 Dec 2026, on the open points above)

1. The HTML ships every card open; a small inline script right after each list
   collapses the cards before they are normally painted.
2. One breakpoint, 700px, for both groups. Above it: no show/hide buttons, two
   programme columns. Cards keep their open state when the width changes.
3. No `aria-controls`: the content follows the button directly.
4. "Mischung anfragen" links to `/#anfrage` and preselects nothing.
5. The example evening holds plain text.
6. It is `programmes.mix` in the `listen` entry.
7. The whole heading row is clickable, but only the title is inside the `<button>`;
   the kind stays a separate line above the heading.
8. Recordings: three in a row from 960px viewport width (880px of content).
9. Recordings, after the design: title and composer on one line, as the works in the
   programme cards, with surnames only (`von Géczy`, `Brahms`; `traditionell` stays).
   `reference/` still shows two lines.
