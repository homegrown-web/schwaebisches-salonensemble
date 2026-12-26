import type { z } from "astro/zod";

/**
 * Marks content that is still missing (CLAUDE.md, ADR 0006). Allowed in dev
 * builds; the production build fails on it.
 */
export const PLACEHOLDER = "[PLACEHOLDER]";

/** Which deploy a build is for. */
export type BuildEnv = "production" | "development";

/**
 * The build environment from process variables: only `SITE_ENV=production`
 * (set by the production deploy) is production; anything else is development.
 */
export function buildEnvFrom(env: Readonly<Record<string, string | undefined>>): BuildEnv {
  return env["SITE_ENV"] === "production" ? "production" : "development";
}

/** Paths (`recordings.0.audio`) of every string in `value` that contains the marker. */
export function findPlaceholders(
  value: unknown,
  path: readonly (string | number)[] = [],
): string[] {
  if (typeof value === "string") return value.includes(PLACEHOLDER) ? [path.join(".")] : [];
  if (Array.isArray(value)) return value.flatMap((item, i) => findPlaceholders(item, [...path, i]));
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => findPlaceholders(item, [...path, key]));
  }
  return [];
}

/**
 * Wraps a content schema so that, in production, every placeholder in the
 * entry is a validation issue at its path, which fails the build. In
 * development the schema is returned unchanged.
 */
export function guardPlaceholders<T extends z.ZodType>(schema: T, buildEnv: BuildEnv): T {
  if (buildEnv !== "production") return schema;
  return schema.superRefine((value, ctx) => {
    for (const path of findPlaceholders(value)) {
      ctx.addIssue({
        code: "custom",
        path: path === "" ? [] : path.split(".").map((p) => (/^\d+$/.test(p) ? Number(p) : p)),
        message: `${PLACEHOLDER} is not allowed in the production build`,
      });
    }
  });
}
