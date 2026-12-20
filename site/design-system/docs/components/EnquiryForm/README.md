# EnquiryForm

Enquiry section "Anfrage" with the full form: occasion, date, place, guests, budget, line-up, name, e-mail, message.

- **Source:** `site/src/components/EnquiryForm.astro`, texts from the `enquiry` entry and the UI strings, occasion labels from `occasions`, values and limits from the endpoint `/api/enquiry`.
- **Look:** lead column (eyebrow, `enquiry-heading`, reassurances with em dashes) and form column on `color-surface`. Submit: full width, `color-action`, `button` label with 0.18em.
- **States:** default; error summary "Bitte prüfen Sie diese Angaben" (bordered `color-action`, links to the fields) plus a message under each field; inline confirmation after sending; without JavaScript the endpoint redirects to the result pages.
- **Rules:** works without JavaScript. One column of fields at 390 px. Required fields say "(Pflichtangabe)"; optional ones "optional". Never use a placeholder as the label.
