/**
 * Values the enquiry endpoint accepts for the choice fields (#54). The Worker
 * cannot read content collections at runtime, so the occasion slugs are
 * listed here; a unit test fails when they drift from the occasions entry.
 * The form (#55) posts these values and shows labels from its content.
 */
import type { EnquiryOptions } from "../src/enquiry/schema";
import { siteConfig } from "../src/site.config";

export const enquiryOptions = {
  /** Slugs of `src/content/occasions/<locale>/occasions.yaml`, in card order. */
  occasions: ["firmenfeier", "privatfeier", "hochzeit", "konzert", "gala-dinner"],
  /** „Sonstiges“: no card of its own, so not in the occasions entry (#170). */
  otherOccasion: "sonstiges",
  /** Budget ranges of the enquiry entry (`budgetLabels`, #157). */
  budgets: ["900-1800", "1800-2700", "ueber-2700", "offen"],
  /** Line-ups of the enquiry entry (`lineUpLabels`, #170); `offen` is the neutral choice. */
  lineUps: ["duo", "trio", "quartett", "quintett", "sextett", "offen"],
  /** Music styles of the enquiry entry (`musicStyleLabels`, #170). */
  musicStyles: ["salonmusik", "tanzmusik", "jazz-latin"],
  locales: siteConfig.locales,
} as const satisfies EnquiryOptions;
