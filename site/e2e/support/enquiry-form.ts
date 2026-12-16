/* eslint-disable @typescript-eslint/no-non-null-assertion -- bodies moved verbatim from locked specs, where `!` after a check is allowed */
import { expect, type Locator, type Page } from "@playwright/test";

// The enquiry form's focused error summary (issue #101, AC6): found from the
// focused element upwards, as the nearest ancestor that holds in-page links
// and lies outside the form. Shared by enquiry-form.spec.ts and
// enquiry-form-states.spec.ts; bodies moved verbatim from those specs.

/**
 * Waits until the error summary has focus: the focused element (or an
 * ancestor of it) holds in-page links and lies outside the form.
 */
export async function waitForFocusedSummary(page: Page): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const form = document.querySelector("main section#anfrage form");
          let el: Element | null = document.activeElement;
          if (!form || !el || el === document.body) return false;
          while (el && !el.querySelector('a[href^="#"]')) el = el.parentElement;
          return !!el && !el.contains(form) && !form.contains(el);
        }),
      { message: "the error summary has focus" },
    )
    .toBe(true);
}

/**
 * Waits until focus has left the submit button and marks the focused summary.
 * Returns the summary and the field names its links point to.
 */
export async function markSummary(
  page: Page,
): Promise<{ summary: Locator; names: (string | null)[] }> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const a = document.activeElement;
        return !!a && a !== document.body && !a.matches('button[type="submit"]');
      }),
    )
    .toBe(true);
  const found = await page.evaluate(() => {
    const form = document.querySelector("#anfrage form")!;
    let summary: Element | null = document.activeElement;
    while (summary && !summary.querySelector('a[href^="#"]')) summary = summary.parentElement;
    if (!summary || summary.contains(form) || form.contains(summary)) return null;
    summary.setAttribute("data-e2e-summary", "");
    return {
      above: !!(summary.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING),
      names: Array.from(summary.querySelectorAll('a[href^="#"]')).map((a) => {
        const target = document.getElementById(a.getAttribute("href")!.slice(1));
        return (
          target?.getAttribute("name") ??
          target?.querySelector("[name]")?.getAttribute("name") ??
          null
        );
      }),
    };
  });
  expect(found, "focused error summary outside the form").not.toBeNull();
  expect(found!.above, "summary above the form").toBe(true);
  return { summary: page.locator("[data-e2e-summary]"), names: found!.names };
}
