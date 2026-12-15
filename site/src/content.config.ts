import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { buildEnvFrom } from "./build/placeholders";
import { createEnquiryContentSchema } from "./schemas/enquiry";
import { createEnsembleSchema } from "./schemas/ensemble";
import { createFactsSchema } from "./schemas/facts";
import { createFooterSchema } from "./schemas/footer";
import { createHeroSchema } from "./schemas/hero";
import { createLegalSchema } from "./schemas/legal";
import { createListenSchema } from "./schemas/listen";
import { createOccasionsSchema } from "./schemas/occasions";
import { createQuotesSchema } from "./schemas/quotes";

/** Hero of the home page, one entry per locale (`hero/<locale>/hero.yaml`). */
const hero = defineCollection({
  loader: glob({ pattern: "*/*.yaml", base: "./src/content/hero" }),
  schema: ({ image }) => createHeroSchema(image),
});

/** Fact band below the hero, one entry per locale (`facts/<locale>/facts.yaml`). */
const facts = defineCollection({
  loader: glob({ pattern: "*/*.yaml", base: "./src/content/facts" }),
  schema: createFactsSchema(),
});

/** Occasions & prices section, one entry per locale (`occasions/<locale>/occasions.yaml`). */
const occasions = defineCollection({
  loader: glob({ pattern: "*/*.yaml", base: "./src/content/occasions" }),
  schema: createOccasionsSchema(),
});

/** Quotes section „Stimmen“, one entry per locale (`quotes/<locale>/quotes.yaml`). */
const quotes = defineCollection({
  loader: glob({ pattern: "*/*.yaml", base: "./src/content/quotes" }),
  schema: createQuotesSchema(),
});
/** Ensemble section with members, one entry per locale (`ensemble/<locale>/ensemble.yaml`). */
const ensemble = defineCollection({
  loader: glob({ pattern: "*/*.yaml", base: "./src/content/ensemble" }),
  schema: ({ image }) => createEnsembleSchema(image),
});

/** Production builds (`SITE_ENV=production`) reject `[PLACEHOLDER]` values. */
const buildEnv = buildEnvFrom(process.env);

/** Listening section: video and recordings, one entry per locale (`listen/<locale>/listen.yaml`). */
const listen = defineCollection({
  loader: glob({ pattern: "*/*.yaml", base: "./src/content/listen" }),
  schema: ({ image }) => createListenSchema(image, buildEnv),
});

/** Site footer: claim and photo credits, one entry per locale (`footer/<locale>/footer.yaml`). */
const footer = defineCollection({
  loader: glob({ pattern: "*/*.yaml", base: "./src/content/footer" }),
  schema: createFooterSchema(),
});

/** Legal pages, one entry per page and locale (`legal/<locale>/impressum.yaml`, …). */
const legal = defineCollection({
  loader: glob({ pattern: "*/*.yaml", base: "./src/content/legal" }),
  schema: createLegalSchema(buildEnv),
});

/** Enquiry section „Anfrage“ with the form's texts, one entry per locale (`enquiry/<locale>/enquiry.yaml`). */
const enquiry = defineCollection({
  loader: glob({ pattern: "*/*.yaml", base: "./src/content/enquiry" }),
  schema: createEnquiryContentSchema(buildEnv),
});

export const collections = {
  hero,
  facts,
  occasions,
  quotes,
  listen,
  ensemble,
  footer,
  legal,
  enquiry,
};
