import { z } from "astro/zod";
import { guardPlaceholders, type BuildEnv } from "../build/placeholders";

/**
 * Builds the schema of a legal page entry (imprint, privacy policy). The text
 * lives in the entry as sections of paragraphs, so the production build's
 * placeholder guard sees all of it. `buildEnv` decides whether
 * `[PLACEHOLDER]` values are allowed (development) or fail the build (production).
 */
export function createLegalSchema(buildEnv: BuildEnv) {
  const text = z.string().trim().min(1);
  const section = z.object({
    /** Optional level-2 heading of the section. */
    heading: text.optional(),
    /** Shown in this order; at least one. */
    paragraphs: z.array(text).min(1),
  });
  return guardPlaceholders(
    z.object({
      /** True until the owner confirms the text. */
      draft: z.boolean(),
      /** Level-1 heading and first part of the document title. */
      title: text,
      /** Shown in this order; at least one. */
      sections: z.array(section).min(1),
    }),
    buildEnv,
  );
}
