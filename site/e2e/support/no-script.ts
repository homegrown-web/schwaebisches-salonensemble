import { expect, type Locator } from "@playwright/test";

/**
 * Asserts that `scope` carries no client JavaScript of its own: no `script`
 * element, no `astro-island` element and no inline `on*` event-handler
 * attribute on it or inside it.
 */
export async function expectNoScriptIn(scope: Locator): Promise<void> {
  await expect(scope).toHaveCount(1);
  await expect(scope.locator("script")).toHaveCount(0);
  await expect(scope.locator("astro-island")).toHaveCount(0);
  const found = await scope.evaluate((root) => {
    const own = root.tagName.toLowerCase();
    const all = [root, ...Array.from(root.querySelectorAll("*"))];
    return {
      own,
      handlers: all.flatMap((el) =>
        el.getAttributeNames().filter((n) => n.toLowerCase().startsWith("on")),
      ),
      tags: all
        .map((el) => el.tagName.toLowerCase())
        .filter((n) => n === "script" || n === "astro-island"),
    };
  });
  expect(found.handlers).toEqual([]);
  expect(found.tags).toEqual([]);
}
