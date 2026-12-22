import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { mobile } from "./support/viewport";
import { ui } from "../src/i18n/ui";
import { tabTo } from "./support/keyboard";

// The calendar button at the date field (issue #170). The browser's own
// picker is outside the page, so `showPicker` is replaced by a recorder.

type Recorder = typeof globalThis & { pickerValues: string[]; pickerMins: string[] };

/** The browser's time in every test, so that the dates typed below are still to come. */
const NOW = "2026-08-01T10:00:00Z";

const formOf = (page: Page): Locator => page.locator("main section#anfrage form");
const dateText = (page: Page): Locator => formOf(page).locator('[name="date"]');
const dateInput = (page: Page): Locator => formOf(page).locator('input[type="date"]');

function calendarButton(page: Page): Locator {
  const name = (ui.de.enquiry as { openCalendar?: string }).openCalendar;
  if (!name) throw new Error("ui.de.enquiry has no openCalendar");
  return formOf(page).getByRole("button", { name, exact: true });
}

/** Fixes the clock and records value and `min` of the form's date input at each `showPicker()` call. */
async function recordPicker(page: Page): Promise<void> {
  await page.clock.setFixedTime(NOW);
  await page.addInitScript(() => {
    const recorder = globalThis as Recorder;
    recorder.pickerValues = [];
    recorder.pickerMins = [];
    HTMLInputElement.prototype.showPicker = function () {
      if (this.type === "date" && this.closest("#anfrage form")) {
        recorder.pickerValues.push(this.value);
        recorder.pickerMins.push(this.min);
      }
    };
  });
}

const pickerValues = (page: Page): Promise<string[]> =>
  page.evaluate(() => (globalThis as Recorder).pickerValues);

test.use(mobile);

test("the button opens the picker by click and by keyboard (#170 AC5, AC7)", async ({ page }) => {
  await recordPicker(page);
  await page.goto("/");
  const button = calendarButton(page);
  await button.click();
  await expect.poll(async () => (await pickerValues(page)).length).toBe(1);

  await dateText(page).focus();
  await tabTo(page, button);
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await pickerValues(page)).length).toBe(2);
});

test("a picked date replaces the text in the locale's format (#170 AC5)", async ({ page }) => {
  await recordPicker(page);
  await page.goto("/");
  await dateText(page).fill("Herbst 2026");
  await calendarButton(page).click();
  await dateInput(page).evaluate((el) => {
    (el as HTMLInputElement).value = "2026-09-14";
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(dateText(page)).toHaveValue("14.09.2026");
});

test("the picker opens at a typed date and empty for other text (#170 AC5)", async ({ page }) => {
  await recordPicker(page);
  await page.goto("/");
  for (const text of ["14.9.2026", "Herbst 2026"]) {
    await dateText(page).fill(text);
    await calendarButton(page).click();
  }
  await expect.poll(() => pickerValues(page)).toEqual(["2026-09-14", ""]);
  await expect(dateText(page)).toHaveValue("Herbst 2026");
});

test.describe("in a browser west of Germany", () => {
  test.use({ timezoneId: "America/New_York" });

  test("the picker offers no day before today in Germany and does not open at a typed past date (#190 AC1)", async ({
    page,
  }) => {
    await recordPicker(page);
    // Loaded at 23:30 on 31 July in Berlin, opened at 00:30 on 1 August.
    await page.clock.setFixedTime("2026-07-31T21:30:00Z");
    await page.goto("/");
    await page.clock.setFixedTime("2026-07-31T22:30:00Z");
    for (const text of ["31.07.2026", "01.08.2026"]) {
      await dateText(page).fill(text);
      await calendarButton(page).click();
    }
    await expect.poll(() => pickerValues(page)).toEqual(["", "2026-08-01"]);
    expect(await page.evaluate(() => (globalThis as Recorder).pickerMins)).toEqual([
      "2026-08-01",
      "2026-08-01",
    ]);
  });
});

test("there is a button only with JavaScript and showPicker(); the text field works without (#170 AC6)", async ({
  page,
  browser,
  baseURL,
}) => {
  await recordPicker(page);
  await page.goto("/");
  await expect(calendarButton(page)).toBeVisible();

  const withoutButton = async (other: Page) => {
    await other.goto("/");
    await expect(calendarButton(other)).toHaveCount(0);
    await dateText(other).fill("Herbst 2026");
    await expect(dateText(other)).toHaveValue("Herbst 2026");
  };

  const noPicker = await page.context().newPage();
  await noPicker.addInitScript(() => {
    Reflect.deleteProperty(HTMLInputElement.prototype, "showPicker");
  });
  await withoutButton(noPicker);

  const context = await browser.newContext({
    baseURL,
    viewport: mobile.viewport,
    javaScriptEnabled: false,
  });
  await withoutButton(await context.newPage());
  await context.close();
});

test("the button is at least 44 x 44 px; its date input is not posted, not focusable and hidden from assistive technology (#170 AC7)", async ({
  page,
}) => {
  await recordPicker(page);
  await page.goto("/");
  const box = await calendarButton(page).boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(43.5);
  expect(box!.height).toBeGreaterThanOrEqual(43.5);

  const input = dateInput(page);
  await expect(input).toHaveCount(1);
  await expect(input).not.toHaveAttribute("name");
  await expect(input).toHaveAttribute("tabindex", "-1");
  await expect(input).toHaveAttribute("aria-hidden", "true");
});
