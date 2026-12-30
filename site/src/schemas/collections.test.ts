import { readdirSync } from "node:fs";
import { z } from "astro/zod";
import { describe, expect, it } from "vitest";
import { readEntry } from "../../tests/content";
import { findPlaceholders, PLACEHOLDER, type BuildEnv } from "../build/placeholders";
import { collectionSchemas } from "./collections";

const contentDir = new URL("../content/", import.meta.url);
const folders = () =>
  readdirSync(contentDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();

type Path = (string | number)[];

const image = () => z.string();
const schemaFor = (env: BuildEnv, name: string) => {
  const factories = collectionSchemas(env) as unknown as Record<
    string,
    (image: () => z.ZodType) => z.ZodType
  >;
  const factory = factories[name];
  if (!factory) throw new Error(`no schema for ${name}`);
  return factory(image);
};
/** Every entry of a collection: one YAML file per entry under `<name>/de/`. */
const entries = (name: string) =>
  readdirSync(new URL(`${name}/de/`, contentDir))
    .filter((f) => f.endsWith(".yaml"))
    .sort()
    .map((file) => ({
      file,
      data: readEntry(new URL(`${name}/de/${file}`, contentDir)) as Record<string, unknown>,
    }));

/** Paths of all strings in a value. */
function stringPaths(value: unknown, path: Path = []): Path[] {
  if (typeof value === "string") return [path];
  if (Array.isArray(value)) return value.flatMap((v, i) => stringPaths(v, [...path, i]));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) => stringPaths(v, [...path, k]));
  }
  return [];
}

function valueAt(data: unknown, path: Path): unknown {
  return path.reduce<unknown>((v, k) => (v as Record<string | number, unknown>)[k], data);
}

function withValue(data: unknown, path: Path, replacement: string): unknown {
  if (path.length === 0) return replacement;
  const [head, ...rest] = path as [string | number, ...Path];
  if (Array.isArray(data)) {
    return data.map((v, i) => (i === head ? withValue(v, rest, replacement) : v));
  }
  const obj = data as Record<string, unknown>;
  return { ...obj, [head]: withValue(obj[head as string], rest, replacement) };
}

const names = folders();

describe("every content folder has a guarded schema and vice versa (AC3)", () => {
  it("has exactly one schema per content folder (AC3)", () => {
    expect(Object.keys(collectionSchemas("production")).sort()).toEqual(names);
  });
});

describe.each(names)("collection %s", (name) => {
  it("validates its real entries, in production only if neither a draft nor holding a placeholder (AC4, #198 AC2)", () => {
    for (const { file, data } of entries(name)) {
      const development = schemaFor("development", name).safeParse(data).success;
      const production = schemaFor("production", name).safeParse(data).success;
      expect(development, file).toBe(true);
      expect(production, file).toBe(data["draft"] !== true && findPlaceholders(data).length === 0);
    }
  });

  it("fails in production with an issue at draft when an entry is a draft (#198 AC1)", () => {
    for (const { file, data } of entries(name)) {
      const result = schemaFor("production", name).safeParse({ ...data, draft: true });
      expect(result.success, file).toBe(false);
      const at = result.error?.issues.map((i) => i.path.join("."));
      expect(at, file).toContain("draft");
    }
  });

  it("accepts a confirmed entry without a placeholder in production (#198 AC2)", () => {
    for (const { file, data } of entries(name)) {
      const result = schemaFor("production", name).safeParse({ ...data, draft: false });
      expect(result.success, file).toBe(findPlaceholders(data).length === 0);
    }
  });

  it("accepts a draft in development (#198 AC3)", () => {
    for (const { file, data } of entries(name)) {
      const result = schemaFor("development", name).safeParse({ ...data, draft: true });
      expect(result.success, file).toBe(true);
    }
  });

  it("fails in production with an issue at the path of any string holding the placeholder (AC1)", () => {
    for (const { file, data } of entries(name)) {
      const paths = stringPaths(data);
      expect(paths.length, file).toBeGreaterThan(0);
      for (const path of paths) {
        const result = schemaFor("production", name).safeParse(withValue(data, path, PLACEHOLDER));
        expect(result.success, `${file} ${path.join(".")}`).toBe(false);
        if (!result.success) {
          const at = result.error.issues.map((i) => i.path.join("."));
          expect(at, `${file} ${path.join(".")}`).toContain(path.join("."));
        }
      }
    }
  });

  it("detects a placeholder inside a longer text (AC1)", () => {
    for (const { file, data } of entries(name)) {
      const path = stringPaths(data)[0] as Path;
      const result = schemaFor("production", name).safeParse(
        withValue(data, path, `${String(valueAt(data, path))} ${PLACEHOLDER}`),
      );
      expect(result.success, file).toBe(false);
      if (!result.success) {
        const at = result.error.issues.map((i) => i.path.join("."));
        expect(at, `${file} ${path.join(".")}`).toContain(path.join("."));
      }
    }
  });

  it("never rejects a placeholder in development where other text is accepted (AC2)", () => {
    for (const { file, data } of entries(name)) {
      for (const path of stringPaths(data)) {
        const schema = schemaFor("development", name);
        if (schema.safeParse(withValue(data, path, "[PLACEHOLDEX]")).success) {
          expect(
            schema.safeParse(withValue(data, path, PLACEHOLDER)).success,
            `${file} ${path.join(".")}`,
          ).toBe(true);
        }
      }
    }
  });
});
