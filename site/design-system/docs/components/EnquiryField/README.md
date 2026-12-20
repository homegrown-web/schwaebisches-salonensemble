# EnquiryField

Labelled text field: label with required marker, optional hint, the control and its error message.

- **Source:** `site/src/components/EnquiryField.astro`. Props: `name`, `label`, `hint`, `placeholder`, `marker`, `error`, `required`, `maxlength`, `type` (text, email), `autocomplete`, `multiline`.
- **Look:** label `caption` (muted), control on `color-page` with a 1px `color-border`, text `body` size, square corners; error: `color-action` border, message `small` in `color-action` (see EnquiryForm, errors).
- **Rules:** hint tied with `aria-describedby`; correct `type` and `autocomplete`.
