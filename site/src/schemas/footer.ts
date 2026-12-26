import { z } from "astro/zod";

/** Builds the schema of the site footer entry: the claim under the name. Photo credits sit at the photos (#176). */
export function createFooterSchema() {
  const text = z.string().trim().min(1);
  return z.object({
    /** Copied from the design; true until an ensemble author confirms the texts. */
    draft: z.boolean(),
    /** Lines under the site name, shown one per line; at least one. */
    claim: z.array(text).min(1),
  });
}
