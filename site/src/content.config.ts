import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { createFactsSchema } from "./schemas/facts";
import { createHeroSchema } from "./schemas/hero";
import { createOccasionsSchema } from "./schemas/occasions";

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

export const collections = { hero, facts, occasions };
