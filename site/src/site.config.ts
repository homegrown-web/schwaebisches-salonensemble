/** Identity and locales of one site. */
interface SiteConfig {
  /** Name of the site, used as the document title. */
  readonly name: string;
  /** Locale served at `/`, e.g. "de". */
  readonly defaultLocale: string;
  /** All locales, default included. Others live under `/<locale>/`. */
  readonly locales: readonly string[];
}

/** Identity and locales of the Salonensemble site. */
export const siteConfig = {
  name: "Schwäbisches Salonensemble",
  defaultLocale: "de",
  locales: ["de"],
} as const satisfies SiteConfig;

/**
 * Production origin, used for canonical and preview URLs, the sitemap and
 * structured data in every build, dev included (#200).
 */
export const siteOrigin = "https://schwaebisches-salonensemble.com";
