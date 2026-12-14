import { z } from "astro/zod";

/** Builds the schema of the fact band entry: short facts, each a value with a label. */
export function createFactsSchema() {
  const text = z.string().trim().min(1);
  return z.object({
    /** Copied from the design; true until an ensemble author confirms the texts. */
    draft: z.boolean(),
    /** Shown in this order; at least one. */
    facts: z.array(z.object({ value: text, label: text })).min(1),
  });
}
