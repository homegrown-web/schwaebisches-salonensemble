import { siteConfig } from "../site.config";

/** A locale the site serves. */
export type Locale = (typeof siteConfig.locales)[number];

/** Visitor microcopy every locale must provide (ADR 0005, ADR 0006). */
export interface UiStrings {
  readonly notFound: {
    /** Full document title. */
    readonly title: string;
    readonly heading: string;
    readonly text: string;
    /** Link to the home page. */
    readonly homeLink: string;
    /** Link to the enquiry form. */
    readonly enquiryLink: string;
  };
}

/**
 * The site's UI strings per locale. They stay here until the core i18n
 * module with default strings exists (ADR 0005); editors do not change them.
 */
export const ui = {
  de: {
    notFound: {
      title: `Seite nicht gefunden – ${siteConfig.name}`,
      heading: "Seite nicht gefunden",
      text: "Diese Seite gibt es nicht oder nicht mehr.",
      homeLink: "Zur Startseite",
      enquiryLink: "Zum Anfrageformular",
    },
  },
} as const satisfies Record<Locale, UiStrings>;
