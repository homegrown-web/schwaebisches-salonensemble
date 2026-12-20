import { z } from "astro/zod";

/** Lowercase letters and digits in hyphen-separated words, e.g. `gala-dinner`. */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Builds the schema of the occasions section entry: intro texts and occasion cards. */
export function createOccasionsSchema() {
  const text = z.string().trim().min(1);
  const occasion = z
    .object({
      /** URL value of the occasion; the enquiry form preselects it from `?anlass=`. */
      slug: z.string().regex(SLUG),
      kind: text,
      title: text,
      description: text,
      lineUp: text,
      duration: text,
      /** Label of the card's enquiry link. */
      action: text,
    })
    // Strict: a leftover `fee` (removed in #157) fails the build instead of vanishing.
    .strict();
  /** The last card: invites any occasion; its link opens the form without a preselection (#157). */
  const anyOccasion = z.object({ kind: text, title: text, description: text, action: text });
  return z.object({
    /** Copied from the design; true until an ensemble author confirms the texts. */
    draft: z.boolean(),
    eyebrow: text,
    heading: text,
    intro: text,
    /** Note below the cards on what the fee includes. */
    footnote: text,
    /** Shown in this order; at least one, slugs unique. */
    occasions: z
      .array(occasion)
      .min(1)
      .superRefine((list, ctx) => {
        const seen = new Set<string>();
        list.forEach(({ slug }, index) => {
          if (seen.has(slug)) {
            ctx.addIssue({
              code: "custom",
              message: `Duplicate occasion slug "${slug}"`,
              path: [index, "slug"],
            });
          }
          seen.add(slug);
        });
      }),
    anyOccasion,
  });
}
