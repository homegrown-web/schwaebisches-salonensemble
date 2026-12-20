// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { colourTokens, DesignSyncError } from "../index";

// Issue #146, AC1: a site's token stylesheet becomes the colour list of the
// design system's tokens.json; the usage note is the comment directly above
// the property.

describe("colourTokens (#146 AC1)", () => {
  it("lists every colour property of :root once, in source order, with name, exact value and usage (AC1)", () => {
    const css = [
      "/*",
      " * Tokens of a site.",
      " */",
      ":root {",
      "  /* Background of every page. */",
      "  --color-page: #FFFFFF;",
      "  /* Weight of display text. */",
      "  --font-weight-display: 500;",
      "  /* Body text on page and surface. */",
      "  --color-text: rgb(43 36 31 / 90%);",
      "  /* Links in running text. */",
      "  --color-link: #7c1618;",
      "}",
    ].join("\n");

    expect(colourTokens(css)).toEqual([
      { name: "color-page", value: "#FFFFFF", usage: "Background of every page." },
      { name: "color-text", value: "rgb(43 36 31 / 90%)", usage: "Body text on page and surface." },
      { name: "color-link", value: "#7c1618", usage: "Links in running text." },
    ]);
  });

  it("leaves out custom properties outside :root (AC1)", () => {
    const css = [
      ":root {",
      "  /* Background of every page. */",
      "  --color-page: #ffffff;",
      "}",
      ".card {",
      "  /* Card background. */",
      "  --color-card: #000000;",
      "}",
    ].join("\n");

    expect(colourTokens(css).map((t) => t.name)).toEqual(["color-page"]);
  });

  it("fails and names the token when a colour property has no usage note (AC1)", () => {
    const css = [
      ":root {",
      "  /* Background of every page. */",
      "  --color-page: #ffffff;",
      "  --color-accent: #89692e;",
      "}",
    ].join("\n");

    expect(() => colourTokens(css)).toThrow(DesignSyncError);
    expect(() => colourTokens(css)).toThrow(/color-accent/);
  });

  it("counts only a comment directly above the property as its usage note (AC1)", () => {
    // The stylesheet's header comment is not the first token's note.
    const afterHeader = [
      "/* Design tokens of the site. */",
      ":root {",
      "  --color-page: #ffffff;",
      "}",
    ];
    expect(() => colourTokens(afterHeader.join("\n"))).toThrow(DesignSyncError);
    expect(() => colourTokens(afterHeader.join("\n"))).toThrow(/color-page/);

    // A note above a non-colour property does not carry over to the next one.
    const afterOther = [
      ":root {",
      "  /* Weight of display text. */",
      "  --font-weight-display: 500;",
      "  --color-border: #918a84;",
      "}",
    ];
    expect(() => colourTokens(afterOther.join("\n"))).toThrow(DesignSyncError);
    expect(() => colourTokens(afterOther.join("\n"))).toThrow(/color-border/);
  });
});
