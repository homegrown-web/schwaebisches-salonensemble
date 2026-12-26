import { describe, expect, it } from "vitest";
import { readEntry } from "../tests/content";
import { enquiryOptions } from "./enquiry-options";

describe("enquiry options", () => {
  it("lists exactly the occasion slugs of the occasions entry (AC2)", () => {
    const entry = readEntry(new URL("../src/content/occasions/de/occasions.yaml", import.meta.url));
    const items = entry["occasions"] as readonly { slug: string }[];
    expect([...enquiryOptions.occasions].sort()).toEqual(items.map((o) => o.slug).sort());
  });
});
