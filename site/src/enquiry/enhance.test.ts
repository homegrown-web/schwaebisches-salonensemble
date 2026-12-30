import { describe, expect, it } from "vitest";
import { preselectedOccasion } from "./enhance";

const slugs = ["firmenfeier", "hochzeit", "gala-dinner"];

describe("preselectedOccasion (AC5)", () => {
  it("returns the slug of a known occasion", () => {
    expect(preselectedOccasion("?anlass=hochzeit", slugs)).toBe("hochzeit");
    expect(preselectedOccasion("?anlass=gala-dinner", slugs)).toBe("gala-dinner");
  });

  it("finds the parameter among others", () => {
    expect(preselectedOccasion("?utm_source=a&anlass=firmenfeier&x=1", slugs)).toBe("firmenfeier");
  });

  it("returns nothing for an unknown slug", () => {
    expect(preselectedOccasion("?anlass=karneval", slugs) ?? null).toBeNull();
  });

  it("returns nothing for an empty parameter", () => {
    expect(preselectedOccasion("?anlass=", slugs) ?? null).toBeNull();
  });

  it("returns nothing without the parameter or without a query", () => {
    expect(preselectedOccasion("?other=hochzeit", slugs) ?? null).toBeNull();
    expect(preselectedOccasion("", slugs) ?? null).toBeNull();
  });

  it("does not match a slug by prefix, case or whitespace", () => {
    expect(preselectedOccasion("?anlass=hoch", slugs) ?? null).toBeNull();
    expect(preselectedOccasion("?anlass=HOCHZEIT", slugs) ?? null).toBeNull();
    expect(preselectedOccasion("?anlass=%20hochzeit", slugs) ?? null).toBeNull();
  });

  it("returns nothing when no occasion is known", () => {
    expect(preselectedOccasion("?anlass=hochzeit", []) ?? null).toBeNull();
  });
});
