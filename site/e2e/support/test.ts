import { test as base, expect } from "@playwright/test";
import type { desktop, mobile } from "./viewport";

export type ViewportPreset = (typeof mobile)["viewportPreset"] | (typeof desktop)["viewportPreset"];

type ViewportOptions = { viewportPreset: ViewportPreset | undefined };

function requirePreset(preset: ViewportPreset | undefined): void {
  if (preset === undefined) {
    throw new Error(
      "No viewport preset declared: add test.use(mobile) or test.use(desktop) " +
        "from e2e/support/viewport.ts (ADR 0009).",
    );
  }
}

/**
 * Playwright's `test` with the viewport guard of ADR 0009: a test that uses
 * `page` or `context` fails before its body unless its file or `describe`
 * declares a preset from `./viewport.ts`.
 */
export const test = base.extend<ViewportOptions>({
  viewportPreset: [undefined, { option: true }],
  context: async ({ context, viewportPreset }, use) => {
    requirePreset(viewportPreset);
    await use(context);
  },
  page: async ({ page, viewportPreset }, use) => {
    requirePreset(viewportPreset);
    await use(page);
  },
});

export { expect };
