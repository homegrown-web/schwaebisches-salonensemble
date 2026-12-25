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
  /** Occasions section on the home page (issues #46, #157). */
  readonly occasions: {
    /** Terms of each card's description list, visually hidden. */
    readonly lineUp: string;
    readonly duration: string;
  };
  /** References section „Referenzen“ on the home page (issue #51). */
  readonly references: {
    /** Label of each reference's fields: visually hidden per reference, visible as column heads on wide screens. */
    readonly occasion: string;
    readonly place: string;
    readonly lineUp: string;
  };
  /** Ensemble section on the home page (issue #53). */
  readonly ensemble: {
    /** Visually hidden suffix of a member's website link, which opens in a new tab. */
    readonly newTab: string;
  };
  /** Credit shown at a photo by a third-party photographer (issue #176). */
  readonly photo: {
    /** Visible label before the credit holder's name. */
    readonly creditLabel: string;
  };
  /** Listening section on the home page (issue #49). */
  readonly listen: {
    /** Label of the button that loads the video and says it connects to YouTube. */
    readonly loadVideo: string;
    /** Fallback link to the video on YouTube when JavaScript is off. */
    readonly watchOnYouTube: string;
    /** Link to the privacy policy below the video, shown before it loads (issue #235). */
    readonly privacyLink: string;
  };
  /** Site footer of every page (issue #57). */
  readonly footer: {
    /** Visible label and accessible name of the jump links. */
    readonly sectionsLabel: string;
    /** Jump link labels the header does not have; the others come from `header`. */
    readonly frame: string;
    readonly enquiry: string;
    /** Visible label of the legal links' list. */
    readonly legalLabel: string;
    readonly imprint: string;
    readonly privacy: string;
  };
  /** Bar fixed at the bottom of the home page on narrow screens (issue #57). */
  readonly enquiryBar: {
    /** Link to the enquiry form. */
    readonly label: string;
  };
  /** Enquiry form „Anfrage“ and its result pages (issue #55). */
  readonly enquiry: {
    /** Added to the label of every required field. */
    readonly requiredMarker: string;
    /** Label of the hidden spam trap that people never see. */
    readonly honeypot: string;
    /** Accessible name of the calendar button in the date field (#170). */
    readonly openCalendar: string;
    /** Heading of the error summary above the form. */
    readonly summaryHeading: string;
    /** Message per form field, shown at the field and in the summary. */
    readonly errors: {
      readonly occasion: string;
      readonly occasionOther: string;
      readonly date: string;
      readonly place: string;
      readonly guests: string;
      readonly budget: string;
      readonly lineUp: string;
      readonly musicStyle: string;
      readonly name: string;
      readonly contact: string;
      readonly message: string;
    };
    /** Shown when sending fails; the contact address follows. */
    readonly sendFailed: string;
    /** Confirmation that replaces the form after sending. */
    readonly sentHeading: string;
    readonly sentText: string;
    /** Static page after sending without JavaScript. */
    readonly successPage: {
      /** Full document title. */
      readonly title: string;
      readonly heading: string;
      readonly text: string;
    };
    /** Static page after a failed send or invalid input without JavaScript. */
    readonly errorPage: {
      /** Full document title. */
      readonly title: string;
      readonly heading: string;
      readonly text: string;
      /** Lead-in of the contact address. */
      readonly mailLead: string;
    };
    /** Link from the result pages back to the form. */
    readonly backLink: string;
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
  occasions: "Anlässe",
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
    occasions: { lineUp: "Besetzung", duration: "Spieldauer" },
    references: { occasion: "Anlass", place: "Auftraggeber / Ort", lineUp: "Besetzung" },
    ensemble: { newTab: "(öffnet in neuem Tab)" },
    photo: { creditLabel: "Foto:" },
    listen: {
      loadVideo: "Video laden — dabei wird eine Verbindung zu YouTube hergestellt",
      watchOnYouTube: "Video auf YouTube ansehen",
      privacyLink: "Mehr dazu in der Datenschutzerklärung",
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
    enquiry: {
      requiredMarker: "(Pflichtangabe)",
      honeypot: "Bitte dieses Feld leer lassen",
      openCalendar: "Datum im Kalender wählen",
      summaryHeading: "Bitte prüfen Sie diese Angaben",
      errors: {
        occasion: "Bitte wählen Sie einen Anlass.",
        occasionOther: "Bitte kürzen Sie die Angabe zum Anlass.",
        date: "Bitte nennen Sie ein Datum ab heute – auch „noch offen“ ist ok.",
        place: "Bitte nennen Sie den Ort.",
        guests: "Bitte kürzen Sie die Angabe zu den Gästen.",
        budget: "Bitte wählen Sie einen der Budgetrahmen.",
        lineUp: "Bitte wählen Sie eine der Besetzungen.",
        musicStyle: "Bitte wählen Sie aus den angezeigten Musikstilen.",
        name: "Bitte nennen Sie Ihren Namen.",
        contact: "Bitte geben Sie eine E-Mail-Adresse oder Telefonnummer an.",
        message: "Bitte kürzen Sie Ihre Nachricht.",
      },
      sendFailed:
        "Ihre Anfrage konnte gerade nicht gesendet werden. Bitte versuchen Sie es später noch einmal oder schreiben Sie uns eine E-Mail:",
      sentHeading: "Vielen Dank für Ihre Anfrage",
      sentText: "Wir haben sie erhalten und melden uns persönlich bei Ihnen.",
      successPage: {
        title: `Anfrage gesendet – ${siteConfig.name}`,
        heading: "Vielen Dank für Ihre Anfrage",
        text: "Wir haben sie erhalten und melden uns persönlich bei Ihnen.",
      },
      errorPage: {
        title: `Anfrage nicht gesendet – ${siteConfig.name}`,
        heading: "Ihre Anfrage wurde nicht gesendet",
        text: "Vielleicht fehlte eine Pflichtangabe, oder beim Senden ist ein Fehler aufgetreten. Bitte versuchen Sie es noch einmal.",
        mailLead: "Sie können uns auch eine E-Mail schreiben:",
      },
      backLink: "Zurück zum Anfrageformular",
    },
    notFound: {
      title: `Seite nicht gefunden – ${siteConfig.name}`,
      heading: "Seite nicht gefunden",
      text: "Diese Seite gibt es nicht oder nicht mehr.",
      homeLink: "Zur Startseite",
      enquiryLink: "Zum Anfrageformular",
    },
  },
} as const satisfies Record<Locale, UiStrings>;
