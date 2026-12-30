import { z } from "astro/zod";

/** Builds the schema of the quotes section entry: intro texts and quotes from third parties. */
export function createQuotesSchema() {
  const text = z.string().trim().min(1);
  const quote = z.object({
    /** The quoted words, including their quotation marks. */
    text,
    /** Who said or wrote it, e.g. a newspaper or a client. */
    source: text,
    /** Optional second line: date, occasion or how the source relates to the ensemble. */
    detail: text.optional(),
  });
  return z.object({
    /** Copied from the design; true until an ensemble author confirms the texts. */
    draft: z.boolean(),
    eyebrow: text,
    heading: text,
    /** Shown in this order; at least one. */
    quotes: z.array(quote).min(1),
  });
}
