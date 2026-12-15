import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { buildEnvFrom } from "./build/placeholders";
import { createEnsembleSchema } from "./schemas/ensemble";
import { createFactsSchema } from "./schemas/facts";
import { createHeroSchema } from "./schemas/hero";
import { createListenSchema } from "./schemas/listen";
import { createOccasionsSchema } from "./schemas/occasions";
import { createQuotesSchema } from "./schemas/quotes";

/** Production builds (`SITE_ENV=production`) reject `[PLACEHOLDER]` values. */
const buildEnv = buildEnvFrom(process.env);

/** One entry per locale: `src/content/<collection>/<locale>/<collection>.yaml`. */
const perLocale = (collection: string) =>
  glob({ pattern: "*/*.yaml", base: `./src/content/${collection}` });

export const collections = {
  /** Hero of the home page. */
  hero: defineCollection({
    loader: perLocale("hero"),
    schema: ({ image }) => createHeroSchema(image),
  }),
  /** Fact band below the hero. */
  facts: defineCollection({ loader: perLocale("facts"), schema: createFactsSchema() }),
  /** Occasions & prices section. */
  occasions: defineCollection({ loader: perLocale("occasions"), schema: createOccasionsSchema() }),
  /** Quotes section „Stimmen“. */
  quotes: defineCollection({ loader: perLocale("quotes"), schema: createQuotesSchema() }),
  /** Listening section: video, recordings and programmes. */
  listen: defineCollection({
    loader: perLocale("listen"),
    schema: ({ image }) => createListenSchema(image, buildEnv),
  }),
  /** Ensemble section with members. */
  ensemble: defineCollection({
    loader: perLocale("ensemble"),
    schema: ({ image }) => createEnsembleSchema(image),
  }),
};
