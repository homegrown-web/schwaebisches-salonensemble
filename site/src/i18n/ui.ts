import { siteConfig } from "../site.config";

/** A locale the site serves. */
export type Locale = (typeof siteConfig.locales)[number];

/** Visitor microcopy every locale must provide (ADR 0005, ADR 0006). */
export interface UiStrings {
  /** Sticky header of every page (issue #29). */
  readonly header: {
    /** Skip link to the page's main content. */
    readonly skipLink: string;
    /** Accessible name of the jump navigation. */
    readonly navLabel: string;
    /** Jump link labels, one per home page section. */
    readonly occasions: string;
    readonly listen: string;
    readonly references: string;
    readonly ensemble: string;
    /** The enquiry action; a button on narrow screens. */
    readonly enquiry: string;
  };
  /** Fact band below the hero on the home page (issue #40). */
  readonly factBand: {
    /** Visually hidden heading that names the band for assistive technology. */
    readonly heading: string;
  };
  /** Occasions & prices section on the home page (issue #46). */
  readonly occasions: {
    /** Terms of each card's description list. */
    readonly lineUp: string;
    readonly duration: string;
    readonly fee: string;
  };
  /** Ensemble section on the home page (issue #53). */
  readonly ensemble: {
    /** Visually hidden suffix of a member's website link, which opens in a new tab. */
    readonly newTab: string;
  };
  /** Listening section on the home page (issue #49). */
  readonly listen: {
    /** Label of the button that loads the video and says it connects to YouTube. */
    readonly loadVideo: string;
    /** Fallback link to the video on YouTube when JavaScript is off. */
    readonly watchOnYouTube: string;
  };
  /** Site footer of every page (issue #57). */
  readonly footer: {
    /** Visible label and accessible name of the jump links. */
    readonly sectionsLabel: string;
    /** Jump link labels the header does not have; the others come from `header`. */
    readonly frame: string;
    readonly enquiry: string;
    /** Visible label and accessible name of the legal links. */
    readonly legalLabel: string;
    readonly imprint: string;
    readonly privacy: string;
  };
  /** Bar fixed at the bottom of the home page on narrow screens (issue #57). */
  readonly enquiryBar: {
    /** Link to the enquiry form. */
    readonly label: string;
  };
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

/** German header strings, typed as plain strings like every locale's. */
const deHeader: UiStrings["header"] = {
  skipLink: "Zum Inhalt springen",
  navLabel: "Abschnitte der Startseite",
  occasions: "Anlässe & Preise",
  listen: "Hören",
  references: "Referenzen",
  ensemble: "Ensemble",
  enquiry: "Anfragen",
};

/**
 * The site's UI strings per locale. They stay here until the core i18n
 * module with default strings exists (ADR 0005); editors do not change them.
 */
export const ui = {
  de: {
    header: deHeader,
    factBand: { heading: "Auf einen Blick" },
    occasions: { lineUp: "Besetzung", duration: "Spieldauer", fee: "Honorar" },
    ensemble: { newTab: "(öffnet in neuem Tab)" },
    listen: {
      loadVideo: "Video laden — dabei wird eine Verbindung zu YouTube hergestellt",
      watchOnYouTube: "Video auf YouTube ansehen",
    },
    footer: {
      sectionsLabel: "Auf dieser Seite",
      frame: "Rahmen & Ablauf",
      enquiry: "Anfrage",
      legalLabel: "Rechtliches",
      imprint: "Impressum",
      privacy: "Datenschutz",
    },
    enquiryBar: { label: "Verfügbarkeit anfragen" },
    notFound: {
      title: `Seite nicht gefunden – ${siteConfig.name}`,
      heading: "Seite nicht gefunden",
      text: "Diese Seite gibt es nicht oder nicht mehr.",
      homeLink: "Zur Startseite",
      enquiryLink: "Zum Anfrageformular",
    },
  },
} as const satisfies Record<Locale, UiStrings>;
