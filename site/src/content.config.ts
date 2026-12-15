import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { buildEnvFrom } from "./build/placeholders";
import { collectionSchemas } from "./schemas/collections";

/** Production builds (`SITE_ENV=production`) reject `[PLACEHOLDER]` values in every collection. */
const schemas = collectionSchemas(buildEnvFrom(process.env));

/** One entry per locale: `src/content/<collection>/<locale>/<collection>.yaml`. */
const perLocale = (collection: keyof typeof schemas) =>
  glob({ pattern: "*/*.yaml", base: `./src/content/${collection}` });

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
  /** Ensemble section with members. */
  ensemble: defineCollection({
    loader: perLocale("ensemble"),
    schema: ({ image }) => schemas.ensemble(image),
  }),
};
