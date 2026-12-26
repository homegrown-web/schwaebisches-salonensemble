/* eslint-disable @typescript-eslint/no-non-null-assertion -- bodies moved verbatim from locked specs, where `!` after a check is allowed */
import { expect, type Locator, type Page } from "@playwright/test";
import { enquiryOptions } from "../../worker/enquiry-options";
import { readEntry } from "../../tests/content";

const OCCASIONS_URL = new URL("../../src/content/occasions/de/occasions.yaml", import.meta.url);

// The enquiry form's focused error summary (issue #101, AC6): found from the
// focused element upwards, as the nearest ancestor that holds in-page links
// and lies outside the form. Shared by enquiry-form.spec.ts and
// enquiry-form-states.spec.ts; bodies moved verbatim from those specs. The
// fill and confirmation helpers below serve enquiry-form-results.spec.ts
// (#91, #92).

/** The occasion value outside the cards („Sonstiges“, #170). */
export function otherOccasion(): string {
  const value = (enquiryOptions as { otherOccasion?: string }).otherOccasion;
  if (!value) throw new Error("enquiryOptions has no otherOccasion");
  return value;
}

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

/**
 * Fills every field of the enquiry form with values that pass client-side
 * validation: the first occasion of the content, the first budget and line-up
 * of the Worker's options, plausible text. Used by enquiry-form-results.spec.ts.
 */
export async function fillValidEnquiry(page: Page): Promise<void> {
  const form = page.locator("main section#anfrage form");
  const radio = (name: string, value: string): Locator =>
    form.locator(`input[type="radio"][name="${name}"][value="${value}"]`);
  const occasions = readEntry(OCCASIONS_URL)["occasions"] as Record<string, unknown>[];
  await radio("occasion", String(occasions[0]!["slug"]).trim()).check();
  await radio("budget", enquiryOptions.budgets[0]!).check();
  await radio("lineUp", enquiryOptions.lineUps[0]!).check();
  const values: Record<string, string> = {
    date: "Herbst 2026",
    place: "Stuttgart",
    guests: "80",
    name: "Test Person",
    contact: "test@example.org",
    message: "Eine Nachricht.",
  };
  for (const [name, value] of Object.entries(values)) {
    await form.locator(`[name="${name}"]`).fill(value);
  }
}

/**
 * Waits until the form is gone and focus rests on a non-empty element in the
 * enquiry section: the confirmation that replaces the form (#55 AC4).
 */
export async function waitForFocusedConfirmation(page: Page): Promise<void> {
  await expect(page.locator("main section#anfrage form")).toHaveCount(0);
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const a = document.activeElement;
          return !!a && !!a.closest("#anfrage") && (a.textContent ?? "").trim().length > 0;
        }),
      { message: "the confirmation has focus" },
    )
    .toBe(true);
}
