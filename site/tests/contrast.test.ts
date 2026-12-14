import { describe, expect, it } from "vitest";
import { contrastFailures, contrastRatio } from "./contrast";

describe("contrastRatio", () => {
  it("is 21 for black on white", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });
  it("is 1 for equal colours", () => {
    expect(contrastRatio("#89692e", "#89692e")).toBeCloseTo(1, 5);
  });
  it("is about 4.48 for #777777 on #FFFFFF", () => {
    expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 2);
  });
  it("is symmetric", () => {
    expect(contrastRatio("#89692e", "#f7f1e8")).toBeCloseTo(
      contrastRatio("#f7f1e8", "#89692e"),
      10,
    );
  });
});

describe("contrastFailures", () => {
  const tokens = { page: "#ffffff", ink: "#000000", pale: "#eeeeee" };

  it("returns an empty list when all pairs pass", () => {
    expect(
      contrastFailures(tokens, [
        { foreground: "ink", background: "page", kind: "text" },
        { foreground: "ink", background: "page", kind: "ui" },
      ]),
    ).toEqual([]);
  });

  it("reports a failing pair with both tokens, ratio and threshold", () => {
    const failures = contrastFailures(tokens, [
      { foreground: "pale", background: "page", kind: "text" },
    ]);
    expect(failures).toHaveLength(1);
    const text = JSON.stringify(failures[0]);
    expect(text).toContain("pale");
    expect(text).toContain("page");
    expect(text).toContain("4.5");
    expect(text).toContain(contrastRatio("#eeeeee", "#ffffff").toString().slice(0, 4));
  });

  it("uses 3 as threshold for large and ui pairs", () => {
    const pairs = (kind: "large" | "ui") => [{ foreground: "pale", background: "page", kind }];
    expect(contrastFailures(tokens, pairs("large"))).toHaveLength(1);
    expect(JSON.stringify(contrastFailures(tokens, pairs("ui"))[0])).toContain("3");
  });

  it("never fails decorative pairs", () => {
    expect(
      contrastFailures(tokens, [{ foreground: "pale", background: "page", kind: "decorative" }]),
    ).toEqual([]);
  });
});
