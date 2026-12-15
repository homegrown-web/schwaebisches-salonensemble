import { expect, test, type Locator, type Page } from "@playwright/test";
import { enquiryOptions } from "../worker/enquiry-options";
import { readEntry } from "../tests/content";
import { expectNoAxeViolations } from "./support/axe";

// Axe scans of the enquiry form's client-side error states (issue #87).
// The initial state is covered by the page gate (a11y.spec.ts); these tests
// scan the markup that appears only after a failed submit.

const OCCASIONS_URL = new URL("../src/content/occasions/de/occasions.yaml", import.meta.url);

const formOf = (page: Page): Locator => page.locator("main section#anfrage form");
const field = (page: Page, name: string): Locator => formOf(page).locator(`[name="${name}"]`);
const radio = (page: Page, name: string, value: string): Locator =>
  formOf(page).locator(`input[type="radio"][name="${name}"][value="${value}"]`);
const submit = (page: Page): Locator => formOf(page).locator('button[type="submit"]');

function firstOccasion(): string {
  const list = readEntry(OCCASIONS_URL)["occasions"] as Record<string, unknown>[];
  return String(list[0]!["slug"]).trim();
}

/** Fills every field validly, except the email, which is not an address. */
async function fillAllButEmail(page: Page): Promise<void> {
  await radio(page, "occasion", firstOccasion()).check();
  await radio(page, "budget", enquiryOptions.budgets[0]!).check();
  await radio(page, "lineUp", enquiryOptions.lineUps[0]!).check();
  const values: Record<string, string> = {
    date: "Herbst 2026",
    place: "Stuttgart",
    guests: "80",
    name: "Test Person",
    email: "keine-adresse",
    message: "Eine Nachricht.",
  };
  for (const [name, value] of Object.entries(values)) await field(page, name).fill(value);
}

/**
 * Waits until the error summary has focus: the focused element (or an
 * ancestor of it) holds in-page links and lies outside the form.
 */
async function waitForFocusedSummary(page: Page): Promise<void> {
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

/** Names of the fields marked aria-invalid (a fieldset counts for its radios). */
async function invalidNames(page: Page): Promise<string[]> {
  return formOf(page).evaluate((form) => {
    const names = new Set<string>();
    for (const el of form.querySelectorAll('[aria-invalid="true"]')) {
      const own = el.getAttribute("name");
      if (own) names.add(own);
      else
        for (const inner of el.querySelectorAll("[name]")) names.add(inner.getAttribute("name")!);
    }
    return [...names].sort();
  });
}

test(
  "the state after submitting the empty form has no critical or serious axe violations (AC1, AC3)",
  { tag: "@a11y" },
  async ({ page }) => {
    await page.goto("/");
    await expect(formOf(page)).toHaveCount(1);
    await submit(page).click();
    await waitForFocusedSummary(page);
    await expectNoAxeViolations(page);
  },
);

test(
  "the state with only an invalid email has no critical or serious axe violations and only the email is marked invalid (AC2, AC3)",
  { tag: "@a11y" },
  async ({ page }) => {
    await page.goto("/");
    await expect(formOf(page)).toHaveCount(1);
    await fillAllButEmail(page);
    await submit(page).click();
    await waitForFocusedSummary(page);
    expect(await invalidNames(page)).toEqual(["email"]);
    await expectNoAxeViolations(page);
  },
);
