import { z } from "astro/zod";
import { describe, expect, it } from "vitest";
import { readEntry } from "../../tests/content";
import { PLACEHOLDER } from "../build/placeholders";
import { createListenSchema } from "./listen";

const image = () => z.string();
const dev = createListenSchema(image, "development");
const prod = createListenSchema(image, "production");

// The real entry is the valid input; mutations are derived from it so the
// tests do not retype the authors' content (.claude/rules/testing.md).
const entry = () =>
  structuredClone(
    readEntry(new URL("../content/listen/de/listen.yaml", import.meta.url)) as Record<
      string,
      unknown
    >,
  );
type Rec = Record<string, unknown>;
const recordings = (e: Record<string, unknown>) => e["recordings"] as Rec[];
const withoutKey = (o: Rec, key: string) => {
  const { [key]: _omitted, ...rest } = o;
  return rest;
};

describe("listen schema (AC5)", () => {
  it("accepts the content entry in development", () => {
    const result = dev.safeParse(entry());
    expect(result.error?.issues ?? []).toEqual([]);
    expect(result.success).toBe(true);
  });

  it("has at least one recording to work with", () => {
    expect(recordings(entry()).length).toBeGreaterThan(0);
  });

  for (const field of ["title", "composer", "audio"]) {
    it(`rejects a recording with an empty ${field}`, () => {
      const e = entry();
      recordings(e)[0] = { ...recordings(e)[0], [field]: "  " };
      expect(dev.safeParse(e).success).toBe(false);
    });

    it(`rejects a recording with a missing ${field}`, () => {
      const e = entry();
      recordings(e)[0] = withoutKey(recordings(e)[0]!, field);
      expect(dev.safeParse(e).success).toBe(false);
    });
  }

  it("rejects an entry without recordings", () => {
    expect(dev.safeParse({ ...entry(), recordings: [] }).success).toBe(false);
    expect(dev.safeParse(withoutKey(entry(), "recordings")).success).toBe(false);
  });

  it("rejects a missing video id", () => {
    expect(dev.safeParse(withoutKey(entry(), "videoId")).success).toBe(false);
    expect(dev.safeParse({ ...entry(), videoId: "" }).success).toBe(false);
  });

  it("rejects a missing poster", () => {
    expect(dev.safeParse(withoutKey(entry(), "poster")).success).toBe(false);
  });

  it("rejects a placeholder audio file in production", () => {
    const e = entry();
    recordings(e)[0] = { ...recordings(e)[0], audio: PLACEHOLDER };
    expect(prod.safeParse(e).success).toBe(false);
  });

  it("rejects a placeholder video id in production", () => {
    expect(prod.safeParse({ ...entry(), videoId: PLACEHOLDER }).success).toBe(false);
  });

  it("accepts placeholder audio and video id in development", () => {
    const e = entry();
    recordings(e)[0] = { ...recordings(e)[0], audio: PLACEHOLDER };
    expect(dev.safeParse({ ...e, videoId: PLACEHOLDER }).success).toBe(true);
  });
});
