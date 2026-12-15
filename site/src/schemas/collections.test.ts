import { readdirSync } from "node:fs";
import { z } from "astro/zod";
import { describe, expect, it } from "vitest";
import { readEntry } from "../../tests/content";
import { PLACEHOLDER, type BuildEnv } from "../build/placeholders";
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
const entry = (name: string) =>
  readEntry(new URL(`${name}/de/${name}.yaml`, contentDir)) as Record<string, unknown>;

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
  it("validates its real entry in both build environments (AC4)", () => {
    for (const env of ["production", "development"] as const) {
      expect(schemaFor(env, name).safeParse(entry(name)).success).toBe(true);
    }
  });

  it("fails in production with an issue at the path of any string holding the placeholder (AC1)", () => {
    const data = entry(name);
    const paths = stringPaths(data);
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      const result = schemaFor("production", name).safeParse(withValue(data, path, PLACEHOLDER));
      expect(result.success, path.join(".")).toBe(false);
      if (!result.success) {
        const at = result.error.issues.map((i) => i.path.join("."));
        expect(at, path.join(".")).toContain(path.join("."));
      }
    }
  });

  it("detects a placeholder inside a longer text (AC1)", () => {
    const data = entry(name);
    const path = stringPaths(data)[0] as Path;
    const result = schemaFor("production", name).safeParse(
      withValue(data, path, `${String(valueAt(data, path))} ${PLACEHOLDER}`),
    );
    expect(result.success).toBe(false);
  });

  it("treats a placeholder in development like any other text (AC2)", () => {
    const data = entry(name);
    const outcome = (replacement: string) =>
      stringPaths(data).map((path) => {
        const r = schemaFor("development", name).safeParse(withValue(data, path, replacement));
        return r.success ? "ok" : r.error.issues.map((i) => i.path.join(".")).join("|");
      });
    expect(outcome(PLACEHOLDER)).toEqual(outcome("[PLACEHOLDEX]"));
  });
});
