/**
 * Documented exceptions to the axe gate (docs/reference.md, Accessibility).
 * Every entry needs the rule, the page, a reason and an issue link.
 */
export interface A11yException {
  /** axe rule id, e.g. "color-contrast". */
  readonly rule: string;
  /** Path of the built page, e.g. "/". */
  readonly page: string;
  readonly reason: string;
  /** Link to the GitHub issue that tracks the exception. */
  readonly issue: string;
}

export const a11yExceptions: readonly A11yException[] = [];
