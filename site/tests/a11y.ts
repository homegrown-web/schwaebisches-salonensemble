import { a11yExceptions, type A11yException } from "./a11y-exceptions";

/**
 * The rules, threshold and exception filter of every axe scan
 * (docs/reference.md, Accessibility). The e2e helper
 * `site/e2e/support/axe.ts` is the only caller in the specs.
 */

/** WCAG 2.2 level AA. */
export const AXE_TAGS: readonly string[] = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** Impacts that fail a scan; `moderate` and `minor` are only reported. */
const BLOCKING_IMPACTS: readonly string[] = ["critical", "serious"];

/** The part of an axe finding the gate decides on. */
export interface Finding {
  readonly id: string;
  readonly impact?: string | null;
}

/**
 * The findings that fail a scan of `pagePath`: critical and serious ones,
 * minus the exceptions granted for that rule on that page.
 */
export function blockingViolations<F extends Finding>(
  violations: readonly F[],
  pagePath: string,
  exceptions: readonly A11yException[] = a11yExceptions,
): F[] {
  return violations.filter(
    (v) =>
      v.impact != null &&
      BLOCKING_IMPACTS.includes(v.impact) &&
      !exceptions.some((e) => e.rule === v.id && e.page === pagePath),
  );
}

/**
 * The page a URL shows, as `a11y-exceptions.ts` names pages: the path
 * without query and hash, so every state of a page shares its exceptions.
 */
export function pagePath(url: string): string {
  return new URL(url).pathname;
}
