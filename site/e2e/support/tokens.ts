import type { Page } from "@playwright/test";

/**
 * Resolves a colour token (`--color-accent`) to the computed `rgb(...)` string
 * the browser reports for an element using it, so tests compare against the
 * token instead of its hex value.
 */
export async function colorToken(page: Page, token: string): Promise<string> {
  return page.evaluate((name) => {
    const el = document.createElement("span");
    el.style.color = `var(${name})`;
    document.body.append(el);
    const out = getComputedStyle(el).color;
    el.remove();
    return out;
  }, token);
}

/** Resolves a font token (`--font-display`) to the computed font-family. */
export async function fontToken(page: Page, token: string): Promise<string> {
  return page.evaluate((name) => {
    const el = document.createElement("span");
    el.style.fontFamily = `var(${name})`;
    document.body.append(el);
    const out = getComputedStyle(el).fontFamily;
    el.remove();
    return out;
  }, token);
}
