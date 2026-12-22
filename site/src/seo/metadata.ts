import type { Locale } from "../i18n/ui";
import { siteConfig, siteOrigin } from "../site.config";

/** Name of the home page's entry in the `pages` collection. */
export const HOME_PAGE = "home";

/** Open Graph locale (`language_TERRITORY`) of each locale. */
export const OG_LOCALES: Readonly<Record<Locale, string>> = { de: "de_DE" };

/** Production URL of the page behind a `pages` entry id (`de/home`, `de/impressum`). */
export function pageUrl(entryId: string): string {
  const [locale, ...rest] = entryId.split("/");
  const page = rest.join("/");
  const prefix = locale === siteConfig.defaultLocale ? "/" : `/${locale}/`;
  return new URL(page === HOME_PAGE ? prefix : `${prefix}${page}/`, siteOrigin).href;
}

export interface MusicGroup {
  readonly name: string;
  readonly url: string;
  readonly description: string;
  readonly image: string;
}

/** JSON-LD of the ensemble; `<` is escaped so no text can close the script element. */
export function musicGroupJsonLd(group: MusicGroup): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "MusicGroup",
    ...group,
  }).replace(/</g, "\\u003c");
}
