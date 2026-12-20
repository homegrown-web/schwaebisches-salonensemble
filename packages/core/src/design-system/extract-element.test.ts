// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { DesignSyncError, extractElement } from "../index";

// Issue #146, AC2: a listed section is cut out of the built page with its
// full markup, wrapped in its ancestors (whose other children are dropped);
// a selector that matches nothing fails the run and names it.

const page =
  '<html lang="de"><head><meta charset="utf-8"><title>T</title></head>' +
  '<body class="home"><header><a href="/">Home</a></header>' +
  '<main id="main"><section class="intro">Intro</section>' +
  '<section id="top" class="hero wide" data-cid><picture><img src="/a.jpg" alt=""></picture>' +
  "<p>Hero<br>text</p></section>" +
  '<section class="hero-like">Not a hero</section></main>' +
  '<div data-enquiry-bar hidden><div class="inner"><div>Nested</div></div><a href="#x">Ask</a></div>' +
  '<div data-enquiry-bar="second">Second bar</div>' +
  "<footer>Footer</footer></body></html>";

describe("extractElement (#146 AC2)", () => {
  it("returns the element's full markup inside its ancestors, other children dropped (AC2)", () => {
    expect(extractElement(page, "section.hero")).toBe(
      '<html lang="de"><body class="home"><main id="main">' +
        '<section id="top" class="hero wide" data-cid><picture><img src="/a.jpg" alt=""></picture>' +
        "<p>Hero<br>text</p></section>" +
        "</main></body></html>",
    );
  });

  it("keeps nested elements of the same tag inside the match (AC2)", () => {
    expect(extractElement(page, "div[data-enquiry-bar]")).toBe(
      '<html lang="de"><body class="home">' +
        '<div data-enquiry-bar hidden><div class="inner"><div>Nested</div></div><a href="#x">Ask</a></div>' +
        "</body></html>",
    );
  });

  it("matches compound selectors of tag, id, class and attribute value (AC2)", () => {
    expect(extractElement(page, "section#top.wide")).toContain("<p>Hero<br>text</p>");
    expect(extractElement(page, '[data-enquiry-bar="second"]')).toContain("Second bar");
    expect(extractElement(page, '[data-enquiry-bar="second"]')).not.toContain("Nested");
    expect(extractElement(page, ".hero-like")).toContain("Not a hero");
    expect(extractElement(page, ".hero-like")).not.toContain("Hero<br>text");
  });

  it("fails and names the selector when nothing matches (AC2)", () => {
    expect(() => extractElement(page, "section.missing")).toThrow(DesignSyncError);
    expect(() => extractElement(page, "section.missing")).toThrow(/section\.missing/);
  });
});
