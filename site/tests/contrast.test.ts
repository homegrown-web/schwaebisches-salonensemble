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
    expect(failures[0]).toMatchObject({ foreground: "pale", background: "page", threshold: 4.5 });
    expect(failures[0]?.ratio).toBeCloseTo(contrastRatio("#eeeeee", "#ffffff"), 5);
  });

  describe("thresholds", () => {
    const grey = { page: "#ffffff", mid: "#777777", light: "#999999" };
    const pair = (foreground: string, kind: "text" | "large" | "ui") => [
      { foreground, background: "page", kind },
    ];

    it("#777777 on white (4.478) fails as text", () => {
      expect(contrastFailures(grey, pair("mid", "text"))).toMatchObject([{ threshold: 4.5 }]);
    });

    it.each(["large", "ui"] as const)("#777777 on white passes as %s", (kind) => {
      expect(contrastFailures(grey, pair("mid", kind))).toEqual([]);
    });

    it.each(["large", "ui"] as const)("#999999 on white (2.849) fails as %s at 3", (kind) => {
      const failures = contrastFailures(grey, pair("light", kind));
      expect(failures).toMatchObject([{ foreground: "light", background: "page", threshold: 3 }]);
      expect(failures[0]?.ratio).toBeCloseTo(2.849, 2);
    });
  });

  it("never fails decorative pairs", () => {
    expect(
      contrastFailures(tokens, [{ foreground: "pale", background: "page", kind: "decorative" }]),
    ).toEqual([]);
  });

  it("throws for an unknown token name", () => {
    expect(() =>
      contrastFailures(tokens, [{ foreground: "nope", background: "page", kind: "text" }]),
    ).toThrow();
    expect(() =>
      contrastFailures(tokens, [{ foreground: "ink", background: "nope", kind: "text" }]),
    ).toThrow();
  });

  it("throws for a colour that is not #rrggbb", () => {
    expect(() =>
      contrastFailures({ a: "#abc", page: "#ffffff" }, [
        { foreground: "a", background: "page", kind: "text" },
      ]),
    ).toThrow();
  });
});

describe("contrastRatio errors", () => {
  it.each(["#abc", "rgb(0,0,0)", "000000", "#gggggg"])("throws for %s", (bad) => {
    expect(() => contrastRatio(bad, "#ffffff")).toThrow();
    expect(() => contrastRatio("#ffffff", bad)).toThrow();
  });
});
