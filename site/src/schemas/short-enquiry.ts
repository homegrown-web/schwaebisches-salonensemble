import { z } from "astro/zod";

/**
 * Builds the schema of the short enquiry entry (#56): the texts around the
 * four-field form „Kurzanfrage“. Labels, error messages and the confirmation
 * are UI strings; the contact address comes from the enquiry entry.
 */
export function createShortEnquirySchema() {
  const text = z.string().trim().min(1);
  return z.object({
    /** Copied from the design; true until an ensemble author confirms the texts. */
    draft: z.boolean(),
    /** Level-2 heading that names the section. */
    heading: text,
    intro: text,
    /** Label of the submit button. */
    submit: text,
    /** Note below the button. */
    note: text,
  });
}
