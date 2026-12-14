import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { createHeroSchema } from "./schemas/hero";

/** Hero of the home page, one entry per locale (`hero/<locale>/hero.yaml`). */
const hero = defineCollection({
  loader: glob({ pattern: "*/*.yaml", base: "./src/content/hero" }),
  schema: ({ image }) => createHeroSchema(image),
});

export const collections = { hero };
