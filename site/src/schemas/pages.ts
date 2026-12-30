import { z } from "astro/zod";

/** Builds the schema of a page's search and preview texts (#200). */
export function createPagesSchema() {
  const text = z.string().trim().min(1);
  return z.object({
    /** True until an ensemble author confirms the texts. */
    draft: z.boolean(),
    /** Full document title; without it the page passes its own title. */
    title: text.optional(),
    /** Meta description, also shown in link previews. */
    description: text,
  });
}
