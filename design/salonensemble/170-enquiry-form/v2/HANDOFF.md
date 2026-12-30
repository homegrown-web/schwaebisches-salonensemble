# Handoff: enquiry form (#170), v2

**Current version.** It replaces the first one (parent folder) and adds the
optional "Musikstil" group; everything else is the same as before.

- **Claude Design project:** "Schwäbisches Salonensemble", page `170-anfrage`
- **Exported:** 22 Dec 2026, read straight from the canvas (no export ZIP); the design files are unchanged
- **Based on:** `dev@9a450ee` and the Design System artifact built from `dev@0cc7c4b`
- **Left out:** Claude Design's runtime (`support.js`, #150); the canvas index
  (`canvas.json`: it covers other pages and links to a private artifact); the
  canvas's copy of the Design System (`ds/`: tokens and fonts come from this
  repo). The `.dc.html` files therefore do not render on their own; `reference/` shows them.

Scope: only the section `#anfrage`. Everything else on the page stays as it is.

## Screens

| File | Width | State | Screenshot |
|---|---|---|---|
| `Anfrage.dc.html` | 1280 | default; holds the whole form | `form-desktop-default.png` |
| `AnfrageDesktopSonstiges.dc.html` | 1280 | "Sonstiges" chosen, free-text date, "noch offen" chosen | `form-desktop-sonstiges.png` |
| `AnfrageDesktopFehler.dc.html` | 1280 | submitted empty: summary and field errors | `form-desktop-errors.png` |
| `AnfrageHandy.dc.html` | 390 | default | `form-phone-default.png` |
| `AnfrageHandySonstiges.dc.html` | 390 | "Sonstiges" chosen, free-text date, "noch offen" chosen | `form-phone-sonstiges.png` |
| `AnfrageHandyFehler.dc.html` | 390 | submitted empty | `form-phone-errors.png` |
| `DatumZustaendeDesktop.dc.html` | 1280 | date field: empty, typed text, picked date, focus on the button, error, without JavaScript | `date-states-desktop.png` |
| `DatumZustaendeHandy.dc.html` | 390 | the same six states | `date-states-phone.png` |
| `Anfrage.dc.html`, two styles chosen | 1280, 390 | multiple choice, taken from the prototype | `music-styles-desktop.png`, `music-styles-phone.png` |
| `Datumsfeld.dc.html` | fluid | the date field used by all of the above | – |

## What changes

1. **Occasion:** sixth chip "Sonstiges" after "Gala-Dinner": 3 × 2 on desktop,
   2 × 3 on phones. While it is chosen, an optional text field follows directly
   below the chips, inside the group. Choosing another occasion hides it again.
2. **Date:** still a required free-text field, now with a calendar button inside
   its right edge, set off by a 1px line. It opens the browser's own picker; the
   choice is written into the field as `14.09.2026`. Typed text can always replace it.
3. **Line-up:** six chips, always three columns: Duo, Trio, Quartett, Quintett,
   Sextett, noch offen. "Trio / Quartett" is now two chips; "noch offen" is the
   neutral option (as in the budget group).
4. **Music style (new in v2):** an optional group between line-up and name with
   three chips in one row: Salonmusik, Tanzmusik, Jazz & Latin. Several can be
   chosen (checkboxes); a second click deselects, so it needs no neutral option.
5. **Compact form on phones:** lower chips and fields, tighter gaps. In the
   default state, occasion to music style measures 742 px at 390 px width (844 px
   screen height, the site header and browser bars not counted). With "Sonstiges"
   chosen it is about 95 px more. An aim, not a criterion to test.

## Values not in the site's tokens

Colours and fonts: none new. All colours are existing tokens or the tints of
`--color-text` the form already uses. **No new token is proposed.**

Layout values that are new in this form (the code has no spacing tokens):

| Value | Where | Desktop | Narrow (form section's content box ≤ 660px) |
|---|---|---|---|
| Chip height | all four groups | 52px (as today) | 44px |
| Chip gap | all four groups | 10px (as today) | 8px |
| Field height | all text fields | 54px (as today) | 48px |
| Gap between form rows | form | 18px (as today) | 14px |
| Columns | line-up and music style groups | 3 equal | 3 equal |
| Chip line height | line-up and music style groups (visible only if a label wraps) | 1.35 | 1.35 |
| Calendar button | date field | 52 × 52px | 52 × 46px |
| Calendar icon | date field | 22px, 1.5px stroke, `--color-text` | same |
| Input padding on the button's side | date field | 64px | 64px |
| Space above the "Sonstiges" field | occasion group | 14px | 14px |

In the design files these appear as `--chip-height`, `--chip-gap`,
`--field-height` and `--form-gap`. Those are local helpers of the design, not
proposed tokens.

## Components

Reused, extended:

- `EnquiryChoice`: a fixed three-column variant (today only `minChipWidth`), the
  compact sizes, room for a field below the chips, and a multiple-choice
  variant with checkboxes (today radios only).
- `EnquiryField`: a slot for a button inside the control, the compact sizes.
- `EnquiryForm`: wiring; error summary and confirmation stay as they are.

New: the calendar button (a real `<button type="button">` with an inline SVG
icon, `aria-hidden`). It is the only new visible control. It opens a second, visually
hidden `<input type="date">`: without a `name`, so it is not posted, and out of
the tab order (`tabindex="-1"`, `aria-hidden="true"`).

## Visitor-facing text (German, copied exactly)

New or changed; all of it is a draft until the owner or an author approves:

- Occasion chip: `Sonstiges`
- Field label: `Welcher Anlass?` · hint: `— optional` · placeholder: `z. B. Vereinsjubiläum`
- Calendar button, accessible name only: `Datum im Kalender wählen`
- Music style legend: `Musikstil — optional, mehrere möglich` · chips:
  `Salonmusik`, `Tanzmusik`, `Jazz & Latin` (the programme titles of `listen.yaml`)
- Line-up chips: `Duo`, `Trio`, `Quartett`, `Quintett`, `Sextett`, `noch offen`

Unchanged: every other text in the form, the date field's label, hint,
placeholder and error message included.

## Accessibility

- Targets at least 44 × 44px, the compact sizes included.
- Contrast: icon 15.3:1; control borders 3.0:1 on surface, 3.4:1 on page; focus
  ring 4.5:1; error text 7.7:1 on surface; selected chip 7.1:1.
- Focus on the calendar button: the site's ring (2px `--color-accent`, offset 3px).
- The error state is never colour alone: message at the field and in the summary.

## Outside this section

The card for any occasion ("Ihr Anlass ist nicht dabei?") opens the form with
"Sonstiges" preselected (`/?anlass=sonstiges#anfrage`, issue #170). Its look and
the form's do not change.

## Rejected

A full-width neutral chip in the line-up group: selected, it looked like the submit button.

## Decided by the owner (21 Dec 2026)

1. **"Sonstiges" field:** shown only while "Sonstiges" is chosen, by CSS alone
   (`:has(input:checked)`, as `EnquiryChoice` already does for the chips), so
   it works the same without JavaScript. This replaces the issue's "without
   JS the free-text field is always visible".
2. **Browser without `showPicker()`:** no calendar button; the field looks as it
   does without JavaScript.
3. **"Trio / Quartett" becomes two chips.** This goes beyond the issue.
4. **Compact sizes on phones.** This goes beyond the issue; it touches the budget
   group's height and gaps, not its content.
5. **Music style group** (v2, 22 Dec 2026). This goes beyond the issue.

## Open points for `/architect`

1. Decision 3 changes `lineUps` in `site/worker/enquiry-options.ts`
   (`trio-quartett` becomes two values, plus one for "noch offen") and
   `lineUpLabels` in `site/src/content/enquiry/de/enquiry.yaml`.
2. Text typed into the "Sonstiges" field and then hidden by another choice must
   not be sent as that occasion's detail: a hidden field is still submitted.
3. A date typed before opening the picker (`14.09.2026`) is preselected there in
   the prototype; free text such as "Herbst 2026" is not.
4. Existing, not changed: at 390px the placeholder "Stadt oder Location" is cut off.
5. Music style needs a new optional field that can hold several values: schema,
   allowed values (`EnquiryOptions`), mail labels and mail text. The
   endpoint keeps only the first value of a repeated key today (`parseFields` in
   `site/src/enquiry/handler.ts`).
6. The music style chips look like the radio groups; only the legend says that
   several can be chosen. Screen readers announce checkboxes.
7. The privacy page names the form's voluntary fields
   (`site/src/content/legal/de/datenschutz.yaml`). "Musikstil" and "Welcher
   Anlass?" are missing there; propose the wording, the owner approves it.
8. Not designed: hover, sending, sending failed (as today); the English locale.
