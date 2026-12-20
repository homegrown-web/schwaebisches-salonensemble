import { z } from "astro/zod";

/** Builds the ensemble section schema around Astro's `image()` helper (or a stub in tests). */
export function createEnsembleSchema<I extends z.ZodType>(image: () => I) {
  const text = z.string().trim().min(1);
  const member = z.object({
    name: text,
    /** Instrument and role, e.g. „Violine und Gesang“. */
    role: text,
    /** Focus („Schwerpunkt“), e.g. „Klassik, Jazz, Latin“; shown below the role (#163). */
    focus: text.optional(),
    /** Own website, if any; https only. The name links to it. */
    website: z.url({ protocol: /^https$/ }).optional(),
  });
  return z.object({
    /** Copied from the design; true until an ensemble author confirms the texts. */
    draft: z.boolean(),
    eyebrow: text,
    heading: text,
    intro: text,
    /** Group photo. */
    image: image(),
    imageAlt: text,
    /** Credit holder of the group photo, shown at the photo; none for the ensemble's own photos (#176). */
    credit: text.optional(),
    /** Label of the closing link to the enquiry form. */
    actionLabel: text,
    /** Shown in this order; at least one. */
    members: z.array(member).min(1),
  });
}
