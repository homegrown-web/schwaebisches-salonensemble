import { z } from "astro/zod";
import { enquiryOptions } from "../../worker/enquiry-options";
import { guardPlaceholders, PLACEHOLDER, type BuildEnv } from "../build/placeholders";

/**
 * Builds the schema of the enquiry section entry (#55): intro texts,
 * reassurances, the form's labels, hints and placeholders, the option labels
 * of budget, line-up and music style (keyed by the values the endpoint accepts) and the
 * address the error page offers. `buildEnv` decides whether `[PLACEHOLDER]`
 * values are allowed (development) or fail the build (production).
 */
export function createEnquiryContentSchema(buildEnv: BuildEnv) {
  const text = z.string().trim().min(1);
  const field = z.object({
    /** Visible label; the UI strings add the required marker. */
    label: text,
    /** Short hint after the label, e.g. „— optional“. */
    hint: text.optional(),
    /** Example value shown inside an empty field. */
    placeholder: text.optional(),
  });
  /** One label per option value, no more and no less. */
  const labelsFor = (values: readonly string[]) =>
    z.strictObject(Object.fromEntries(values.map((value) => [value, text])));

  return guardPlaceholders(
    z.object({
      /** Copied from the design; true until an ensemble author confirms the texts. */
      draft: z.boolean(),
      eyebrow: text,
      /** Level-2 heading; `headingEmphasis` follows it, emphasised. */
      heading: text,
      headingEmphasis: text.optional(),
      intro: text,
      /** Shown in this order next to the form; at least one. */
      reassurances: z.array(text).min(1),
      fields: z.object({
        occasion: field,
        /** Free text shown while the other occasion is chosen (#170). */
        occasionOther: field,
        date: field,
        place: field,
        guests: field,
        budget: field,
        lineUp: field,
        musicStyle: field,
        name: field,
        contact: field,
        message: field,
      }),
      /** Chip after the occasions of the cards, e.g. „Sonstiges“ (#170). */
      otherOccasionLabel: text,
      budgetLabels: labelsFor(enquiryOptions.budgets),
      lineUpLabels: labelsFor(enquiryOptions.lineUps),
      musicStyleLabels: labelsFor(enquiryOptions.musicStyles),
      /** Label of the submit button. */
      submit: text,
      /** Privacy note below the button; the link to the privacy page follows it. */
      privacy: text,
      /** Address the error page offers; `[PLACEHOLDER]` until the owner names it. */
      contactEmail: z.union([z.literal(PLACEHOLDER), z.email()]),
    }),
    buildEnv,
  );
}
