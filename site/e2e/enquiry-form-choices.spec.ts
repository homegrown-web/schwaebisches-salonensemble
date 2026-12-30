import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { mobile } from "./support/viewport";
import { enquiryOptions } from "../worker/enquiry-options";
import { readEntry } from "../tests/content";
import { otherOccasion } from "./support/enquiry-form";

// The other occasion with its text field and the music styles (issue #170).
// The radio groups themselves are covered by enquiry-form.spec.ts.

const ENQUIRY_URL = new URL("../src/content/enquiry/de/enquiry.yaml", import.meta.url);
const norm = (v: string) => v.replace(/\s+/g, " ").trim();

const formOf = (page: Page): Locator => page.locator("main section#anfrage form");
const occasion = (page: Page, value: string): Locator =>
  formOf(page).locator(`input[type="radio"][name="occasion"][value="${value}"]`);

test.use(mobile);

test(
  "the other occasion comes last, after the cards' occasions (#170 AC1)",
  { tag: "@structure" },
  async ({ page }) => {
    await page.goto("/");
    const values = await formOf(page)
      .locator('input[type="radio"][name="occasion"]')
      .evaluateAll((nodes) => nodes.map((n) => (n as HTMLInputElement).value));
    expect(values).toEqual([...enquiryOptions.occasions, otherOccasion()]);
  },
);

for (const javaScriptEnabled of [true, false]) {
  test.describe(`${javaScriptEnabled ? "with" : "without"} JavaScript`, () => {
    test.use({ javaScriptEnabled });

    test("the optional text field shows only while the other occasion is chosen (#170 AC2)", async ({
      page,
    }) => {
      await page.goto("/");
      const text = formOf(page).locator('[name="occasionOther"]');
      await expect(text).toHaveCount(1);
      await expect(text).toBeHidden();

      await occasion(page, otherOccasion()).check();
      await expect(text).toBeVisible();
      await expect(text).toHaveAccessibleName(/\S/);
      await expect(text).toHaveAttribute("maxlength", "100");
      await expect(text).not.toHaveAttribute("required");

      await occasion(page, enquiryOptions.occasions[0]).check();
      await expect(text).toBeHidden();
    });
  });
}

test("music styles are an optional group of checkboxes with a legend and the entry's labels; several can be chosen and unchosen (#170 AC9)", async ({
  page,
}) => {
  await page.goto("/");
  const checkbox = page.locator('input[type="checkbox"][name="musicStyle"]');
  const boxes = formOf(page).locator(checkbox);
  expect(await boxes.count()).toBeGreaterThan(1);
  const labels = readEntry(ENQUIRY_URL)["musicStyleLabels"] as Record<string, string>;
  const { musicStyles } = enquiryOptions;
  expect(
    await boxes.evaluateAll((nodes) => nodes.map((n) => (n as HTMLInputElement).value)),
  ).toEqual([...musicStyles]);

  const group = formOf(page).locator("fieldset").filter({ has: checkbox });
  await expect(group).toHaveCount(1);
  await expect(group.locator("legend")).toHaveText(/\S/);
  for (const [i, value] of musicStyles.entries()) {
    await expect(boxes.nth(i)).toHaveAccessibleName(norm(String(labels[value])));
    await expect(boxes.nth(i)).not.toHaveAttribute("required");
    await expect(boxes.nth(i)).not.toBeChecked();
  }

  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await expect(boxes.nth(0)).toBeChecked();
  await boxes.nth(0).uncheck();
  await expect(boxes.nth(0)).not.toBeChecked();
  await expect(boxes.nth(1)).toBeChecked();
});
