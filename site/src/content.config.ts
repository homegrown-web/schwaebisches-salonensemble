import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { buildEnvFrom } from "./build/placeholders";
import { collectionSchemas } from "./schemas/collections";

/** Production builds (`SITE_ENV=production`) reject `[PLACEHOLDER]` values in every collection. */
const schemas = collectionSchemas(buildEnvFrom(process.env));

/**
 * Entries per locale: `src/content/<collection>/<locale>/*.yaml`, one per
 * locale (`hero/de/hero.yaml`) or, for `legal`, one per page. The id is the
 * path without `.yaml` (`de/hero`).
 */
const perLocale = (collection: keyof typeof schemas) =>
  glob({
    pattern: "*/*.yaml",
    base: `./src/content/${collection}`,
    // `<locale>/<file>` as written: the default would lowercase `shortEnquiry`.
    generateId: ({ entry }) => entry.replace(/\.yaml$/, ""),
  });

export const collections = {
  /** Hero of the home page. */
  hero: defineCollection({
    loader: perLocale("hero"),
    schema: ({ image }) => schemas.hero(image),
  }),
  /** Fact band below the hero. */
  facts: defineCollection({ loader: perLocale("facts"), schema: schemas.facts() }),
  /** Occasions & prices section. */
  occasions: defineCollection({ loader: perLocale("occasions"), schema: schemas.occasions() }),
  /** Quotes section „Stimmen“. */
  quotes: defineCollection({ loader: perLocale("quotes"), schema: schemas.quotes() }),
  /** Listening section: video, recordings and programmes. */
  listen: defineCollection({
    loader: perLocale("listen"),
    schema: ({ image }) => schemas.listen(image),
  }),
  /** References section „Referenzen“: photos and the list of past engagements. */
  references: defineCollection({
    loader: perLocale("references"),
    schema: ({ image }) => schemas.references(image),
  }),
  /** Frame & procedure section „Rahmen & Ablauf“: practical facts and the steps to a booking. */
  frame: defineCollection({ loader: perLocale("frame"), schema: schemas.frame() }),
  /** Ensemble section with members. */
  ensemble: defineCollection({
    loader: perLocale("ensemble"),
    schema: ({ image }) => schemas.ensemble(image),
  }),
  /** Site footer: claim and photo credits. */
  footer: defineCollection({ loader: perLocale("footer"), schema: schemas.footer() }),
  /** Legal pages (`legal/<locale>/impressum.yaml`, …). */
  legal: defineCollection({ loader: perLocale("legal"), schema: schemas.legal() }),
  /** Enquiry section „Anfrage“ with the form's texts. */
  enquiry: defineCollection({ loader: perLocale("enquiry"), schema: schemas.enquiry() }),
  /** Short enquiry „Kurzanfrage“ on the home page (#56). */
  shortEnquiry: defineCollection({
    loader: perLocale("shortEnquiry"),
    schema: schemas.shortEnquiry(),
  }),
};
