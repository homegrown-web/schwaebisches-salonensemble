/**
 * The viewport presets of ADR 0009. A spec declares its width with
 * `test.use(mobile)` or `test.use(desktop)`; the Playwright projects name
 * the engine only. `viewportPreset` lets the guard in `./test.ts` see that
 * a preset was declared.
 */
export const mobile = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  viewportPreset: "mobile",
} as const;

export const desktop = {
  viewport: { width: 1280, height: 800 },
  viewportPreset: "desktop",
} as const;
