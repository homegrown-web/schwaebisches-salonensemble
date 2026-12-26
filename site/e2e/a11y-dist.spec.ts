import { expect, test } from "@playwright/test";
import { existsSync } from "node:fs";
import { dist, htmlFiles, toPath } from "./support/built-pages";

// The a11y gate's checks of `dist` (issue #101, AC7, ADR 0009 Files level):
// they read the build and open no page. The scans are in a11y.spec.ts.

if (!existsSync(dist)) {
  test("built site exists for the a11y gate (AC4)", { tag: "@a11y" }, () => {
    expect(existsSync(dist), `no build at ${dist}; run "pnpm build" first`).toBe(true);
  });
} else {
  const paths = htmlFiles(dist).map(toPath).sort();

  test("the a11y gate includes the start page (AC4)", { tag: "@a11y" }, () => {
    expect(paths).toContain("/");
  });
}
