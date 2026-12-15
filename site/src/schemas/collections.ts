import type { z } from "astro/zod";
import { guardPlaceholders, type BuildEnv } from "../build/placeholders";
import { createEnquiryContentSchema } from "./enquiry";
import { createEnsembleSchema } from "./ensemble";
import { createFactsSchema } from "./facts";
import { createFooterSchema } from "./footer";
import { createFrameSchema } from "./frame";
import { createHeroSchema } from "./hero";
import { createLegalSchema } from "./legal";
import { createListenSchema } from "./listen";
import { createOccasionsSchema } from "./occasions";
import { createQuotesSchema } from "./quotes";
import { createReferencesSchema } from "./references";
import { createShortEnquirySchema } from "./short-enquiry";

/**
 * The schema of every content collection, keyed by its folder under
 * `src/content/`. Each takes Astro's `image()` helper (or a stub in tests).
 * In production every schema rejects `[PLACEHOLDER]` values, so a missing
 * text fails the build instead of going live (issue #70).
 */
export function collectionSchemas(buildEnv: BuildEnv) {
  const guard = <T extends z.ZodType>(schema: T): T => guardPlaceholders(schema, buildEnv);
  return {
    hero: <I extends z.ZodType>(image: () => I) => guard(createHeroSchema(image)),
    facts: () => guard(createFactsSchema()),
    occasions: () => guard(createOccasionsSchema()),
    quotes: () => guard(createQuotesSchema()),
    // Guards itself: it also allows the placeholder where a file is still missing.
    listen: <I extends z.ZodType>(image: () => I) => createListenSchema(image, buildEnv),
    references: <I extends z.ZodType>(image: () => I) => guard(createReferencesSchema(image)),
    frame: () => guard(createFrameSchema()),
    ensemble: <I extends z.ZodType>(image: () => I) => guard(createEnsembleSchema(image)),
    footer: () => guard(createFooterSchema()),
    // Guards itself (#57).
    legal: () => createLegalSchema(buildEnv),
    // Guards itself: it also allows the placeholder for the contact address (#55).
    enquiry: () => createEnquiryContentSchema(buildEnv),
    shortEnquiry: () => guard(createShortEnquirySchema()),
  };
}
