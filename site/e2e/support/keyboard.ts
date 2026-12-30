import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Presses Tab until `target` has focus, so a keyboard test does not depend
 * on what comes before it on the page (skip link, header). Fails after
 * `maxPresses` presses.
 */
export async function tabTo(page: Page, target: Locator, maxPresses = 20): Promise<void> {
  for (let i = 0; i < maxPresses; i++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((el) => el === document.activeElement)) return;
  }
  await expect(target, `not reached within ${maxPresses} Tab presses`).toBeFocused();
}
