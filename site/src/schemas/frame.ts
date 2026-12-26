import { z } from "astro/zod";

/** Builds the schema of the frame & procedure section „Rahmen & Ablauf“: practical facts and the steps to a booking. */
export function createFrameSchema() {
  const text = z.string().trim().min(1);
  return z.object({
    /** Copied from the design; true until an ensemble author confirms the texts. */
    draft: z.boolean(),
    eyebrow: text,
    heading: text,
    /** Practical facts (duration, set-up, …), shown in this order; at least one. */
    facts: z.array(z.object({ term: text, value: text })).min(1),
    /** Steps from enquiry to contract, shown and numbered in this order; at least one. */
    steps: z.array(z.object({ title: text, text })).min(1),
  });
}
