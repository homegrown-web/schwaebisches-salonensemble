import type { z } from "astro/zod";
import { guardDrafts } from "../build/drafts";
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
import { createPagesSchema } from "./pages";
import { createQuotesSchema } from "./quotes";
import { createReferencesSchema } from "./references";

/**
 * The schema of every content collection, keyed by its folder under
 * `src/content/`. Each takes Astro's `image()` helper (or a stub in tests).
 * In production every schema rejects `[PLACEHOLDER]` values and drafts, so a
 * missing or unconfirmed text fails the build instead of going live (#70, #198).
 */
export function collectionSchemas(buildEnv: BuildEnv) {
  const confirmed = <T extends z.ZodType>(schema: T): T => guardDrafts(schema, buildEnv);
  const guard = <T extends z.ZodType>(schema: T): T =>
    confirmed(guardPlaceholders(schema, buildEnv));
  return {
    hero: <I extends z.ZodType>(image: () => I) => guard(createHeroSchema(image)),
    facts: () => guard(createFactsSchema()),
    occasions: () => guard(createOccasionsSchema()),
    quotes: () => guard(createQuotesSchema()),
    // Guards placeholders itself: it also allows them where a file is still missing.
    listen: <I extends z.ZodType>(image: () => I) => confirmed(createListenSchema(image, buildEnv)),
    references: <I extends z.ZodType>(image: () => I) => guard(createReferencesSchema(image)),
    frame: () => guard(createFrameSchema()),
    ensemble: <I extends z.ZodType>(image: () => I) => guard(createEnsembleSchema(image)),
    footer: () => guard(createFooterSchema()),
    pages: () => guard(createPagesSchema()),
    // Guards placeholders itself (#57).
    legal: () => confirmed(createLegalSchema(buildEnv)),
    // Guards placeholders itself: it also allows them for the contact address (#55).
    enquiry: () => confirmed(createEnquiryContentSchema(buildEnv)),
  };
}
