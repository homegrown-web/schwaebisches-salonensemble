import type { z } from "astro/zod";
import type { BuildEnv } from "./placeholders";

/**
 * Wraps a content schema so that, in production, an entry its authors have
 * not confirmed yet (`draft: true`, ADR 0006) is a validation issue at
 * `draft`, which fails the build. In development the schema is returned
 * unchanged.
 */
export function guardDrafts<T extends z.ZodType>(schema: T, buildEnv: BuildEnv): T {
  if (buildEnv !== "production") return schema;
  return schema.superRefine((value, ctx) => {
    if (value !== null && typeof value === "object" && "draft" in value && value.draft === true) {
      ctx.addIssue({
        code: "custom",
        path: ["draft"],
        message: "draft: true is not allowed in the production build; an author has to confirm it",
      });
    }
  });
}
