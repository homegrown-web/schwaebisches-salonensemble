import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";
import { expectNoAxeViolations } from "./support/axe";
import {
  fillValidEnquiry,
  waitForFocusedConfirmation,
  waitForFocusedSummary,
} from "./support/enquiry-form";

// Axe scans of the enquiry form's states after the server has answered
// (issues #91 and #92). The endpoint is replaced with page.route, so no
// request reaches the Worker.

const ENDPOINT = "**/api/enquiry";

for (const preset of [mobile, desktop]) {
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test(
      "the state after the server rejects two fields has no critical or serious axe violations (#91 AC1, AC2)",
      { tag: "@a11y" },
      async ({ page }) => {
        let calls = 0;
        await page.route(ENDPOINT, (route) => {
          calls++;
          return route.fulfill({ status: 400, json: { ok: false, invalid: ["contact", "place"] } });
        });
        await page.goto("/");
        await fillValidEnquiry(page);
        await page.locator('main section#anfrage form button[type="submit"]').click();
        await waitForFocusedSummary(page);
        expect(calls).toBe(1);
        await expectNoAxeViolations(page);
      },
    );

    test(
      "the confirmation after a successful submission has no critical or serious axe violations (#92 AC1, AC2)",
      { tag: "@a11y" },
      async ({ page }) => {
        let calls = 0;
        await page.route(ENDPOINT, (route) => {
          calls++;
          return route.fulfill({ status: 200, json: { ok: true } });
        });
        await page.goto("/");
        await fillValidEnquiry(page);
        await page.locator('main section#anfrage form button[type="submit"]').click();
        await waitForFocusedConfirmation(page);
        expect(calls).toBe(1);
        await expectNoAxeViolations(page);
      },
    );
  });
}
