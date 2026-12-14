import { z } from "astro/zod";

/** Builds the hero schema around Astro's `image()` helper (or a stub in tests). */
export function createHeroSchema<I extends z.ZodType>(image: () => I) {
  const text = z.string().trim().min(1);
  return z.object({
    /** Copied from the design; true until an ensemble author confirms the texts. */
    draft: z.boolean(),
    tagline: text,
    heading: text,
    lead: text,
    actionLabel: text,
    /** In-page anchor (`#…`) or site path (`/…`); never another origin (`//…`). */
    actionHref: z.string().regex(/^(#\S*|\/(?!\/)\S*)$/),
    image: image(),
    imageAlt: text,
  });
}
