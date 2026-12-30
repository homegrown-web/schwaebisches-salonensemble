import { z } from "astro/zod";

/** Builds the references section schema around Astro's `image()` helper (or a stub in tests). */
export function createReferencesSchema<I extends z.ZodType>(image: () => I) {
  const text = z.string().trim().min(1);
  const photo = z.object({
    image: image(),
    alt: text,
    caption: text,
    /** Credit holder, shown at the photo; none for the ensemble's own photos (#176). */
    credit: text.optional(),
    /** Focal point of the crop as CSS `object-position`, e.g. „50% 42%“; centre if absent. */
    focus: z
      .string()
      .regex(/^\d{1,3}% \d{1,3}%$/)
      .optional(),
  });
  const reference = z.object({
    occasion: text,
    /** Client or place. */
    place: text,
    lineUp: text,
  });
  return z.object({
    /** Copied from the design; true until an ensemble author confirms the texts. */
    draft: z.boolean(),
    eyebrow: text,
    heading: text,
    intro: text,
    /** Shown in this order; at least one. */
    photos: z.array(photo).min(1),
    /** Shown in this order; at least one. */
    references: z.array(reference).min(1),
  });
}
