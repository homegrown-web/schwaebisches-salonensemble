# EnquiryChoice

Radio group drawn as chips: a fieldset with legend, one radio per option and an error message.

- **Source:** `site/src/components/EnquiryChoice.astro`. Props: `name`, `label`, `hint`, `marker`, `error`, `required`, `options`, `wide` (left-aligned, larger text: the occasions), `minChipWidth` (120, 130 or 140).
- **Look:** chips on `color-page` with a 1px `color-border`, text `small` (`text` when wide); selected: `color-action` fill, `color-ivory` text; error: `color-action` border and message.
- **Rules:** each radio covers its chip, so the whole chip is the control. Real radio inputs, keyboard operable without JavaScript.
