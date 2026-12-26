import { expect, test } from "@playwright/test";
import { ui } from "../../src/i18n/ui";
import { siteConfig } from "../../src/site.config";

// Read-only checks against a deployed site (projects `deployed` and `smoke`,
// issue #20). They never submit forms and assert no editorial wording.

test("home page answers 200 in the default locale with one h1", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.locator("html")).toHaveAttribute("lang", siteConfig.defaultLocale);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

test("an unknown path answers 404 with the 404 page", async ({ page }) => {
  const response = await page.goto("/smoke-check-missing-page/");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(ui.de.notFound.heading);
});
