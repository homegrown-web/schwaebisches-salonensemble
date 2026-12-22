import { describe, expect, it } from "vitest";
import { enquiryOptions } from "../../worker/enquiry-options";
import { PLACEHOLDER } from "../build/placeholders";
import { readEntry } from "../../tests/content";
import { createEnquiryContentSchema } from "./enquiry";

const dev = createEnquiryContentSchema("development");
const prod = createEnquiryContentSchema("production");

type Json = Record<string, unknown>;

/** A fresh copy of the de entry: the tests change it, never the file. */
function entry(): Json {
  const read = readEntry(new URL("../content/enquiry/de/enquiry.yaml", import.meta.url));
  return structuredClone(read) as Json;
}

/** Paths of every string whose key or an ancestor key names a label of a field. */
function labelPaths(value: unknown, path: string[] = [], inLabel = false): string[][] {
  if (typeof value === "string") return inLabel ? [path] : [];
  if (value === null || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.entries(value).flatMap(([key, item]) => {
    // Option labels are keyed by the option values; they have their own tests.
    const options = key === "budgetLabels" || key === "lineUpLabels";
    return labelPaths(item, [...path, key], !options && (inLabel || /label/i.test(key)));
  });
}

function without(root: Json, path: string[]): Json {
  const copy = structuredClone(root);
  let node = copy as Record<string, unknown>;
  for (const key of path.slice(0, -1)) node = node[key] as Record<string, unknown>;
  Reflect.deleteProperty(node, path[path.length - 1]!);
  return copy;
}

describe("enquiry content schema (AC2)", () => {
  it("accepts the de content entry in development", () => {
    const result = dev.safeParse(entry());
    expect(result.error?.issues ?? []).toEqual([]);
  });

  it("rejects an entry in which any field label is missing", () => {
    const paths = labelPaths(entry());
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      expect(dev.safeParse(without(entry(), path)).success, path.join(".")).toBe(false);
    }
  });

  it("rejects an empty or whitespace-only label", () => {
    const [path] = labelPaths(entry());
    expect(path).toBeDefined();
    for (const blank of ["", "   "]) {
      const data = entry();
      let node = data as Record<string, unknown>;
      for (const key of path!.slice(0, -1)) node = node[key] as Record<string, unknown>;
      node[path![path!.length - 1]!] = blank;
      expect(dev.safeParse(data).success, JSON.stringify(blank)).toBe(false);
    }
  });

  it("rejects an empty list of reassurances and a missing one", () => {
    expect(dev.safeParse({ ...entry(), reassurances: [] }).success).toBe(false);
    expect(dev.safeParse(without(entry(), ["reassurances"])).success).toBe(false);
  });

  it("rejects an empty reassurance", () => {
    expect(dev.safeParse({ ...entry(), reassurances: ["Text", " "] }).success).toBe(false);
  });

  it("accepts a placeholder as contact email in development", () => {
    expect(dev.safeParse({ ...entry(), contactEmail: PLACEHOLDER }).success).toBe(true);
  });

  it("rejects a placeholder as contact email in production", () => {
    expect(prod.safeParse({ ...entry(), contactEmail: PLACEHOLDER }).success).toBe(false);
  });

  it("accepts the de entry's contactEmail in production, so it is no placeholder (#158 AC3)", () => {
    const result = prod.safeParse(entry());
    expect(result.error?.issues.filter((i) => i.path[0] === "contactEmail") ?? []).toEqual([]);
  });

  it("accepts a real contact email in production", () => {
    const result = prod.safeParse({ ...entry(), contactEmail: "kontakt@example.org" });
    expect(result.error?.issues ?? []).toEqual([]);
  });
});

describe("enquiry content schema: option labels (AC2)", () => {
  const groups = [
    ["budgetLabels", enquiryOptions.budgets],
    ["lineUpLabels", enquiryOptions.lineUps],
    // #170 AC9
    ["musicStyleLabels", enquiryOptions.musicStyles],
  ] as const;

  for (const [name, values] of groups) {
    it(`${name} of the de entry has a label for each option value`, () => {
      const labels = entry()[name] as Record<string, string>;
      expect(Object.keys(labels).sort()).toEqual([...values].sort());
    });

    it(`rejects ${name} without a label for one option value`, () => {
      for (const value of values) {
        expect(dev.safeParse(without(entry(), [name, value])).success, value).toBe(false);
      }
    });

    it(`rejects ${name} with a label for an unknown value`, () => {
      const data = entry();
      (data[name] as Record<string, string>)["not-an-option"] = "Etwas";
      expect(dev.safeParse(data).success).toBe(false);
    });
  }
});
