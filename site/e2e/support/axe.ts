import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { AXE_TAGS, blockingViolations, pagePath } from "../../tests/a11y";
import { a11yExceptions } from "../../tests/a11y-exceptions";

/**
 * The one way to run an axe scan in the e2e specs (issue #83): WCAG 2.2 AA
 * tags, fails on critical and serious findings, honours a11y-exceptions.ts
 * for the page being scanned, in any state.
 *
 * Only tests tagged `@a11y` may call it, so `pnpm test:a11y` runs every scan
 * and `pnpm test:e2e` none.
 */
export async function expectNoAxeViolations(page: Page): Promise<void> {
  const info = test.info();
  if (!info.tags.includes("@a11y")) {
    throw new Error(
      `expectNoAxeViolations: the test "${info.title}" must carry the @a11y tag (docs/reference.md, Accessibility)`,
    );
  }
  const path = pagePath(page.url());
  const { violations } = await new AxeBuilder({ page }).withTags([...AXE_TAGS]).analyze();
  const blocking = blockingViolations(violations, path, a11yExceptions).map((v) => ({
    rule: v.id,
    impact: v.impact,
    help: v.help,
    targets: v.nodes.map((n) => n.target.join(" ")),
  }));
  expect(blocking, `axe violations on ${path}`).toEqual([]);
}
