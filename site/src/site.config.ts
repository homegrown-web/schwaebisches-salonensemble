import type { SiteConfig } from "@homegrown-web/core";

/** Identity and locales of the Salonensemble site. */
export const siteConfig = {
  name: "Schwäbisches Salonensemble",
  defaultLocale: "de",
  locales: ["de"],
} as const satisfies SiteConfig;

/**
 * Production origin, used for canonical and preview URLs, the sitemap and
 * structured data in every build, dev included (#200). Not part of
 * `SiteConfig`: that type is the core's public API.
 */
export const siteOrigin = "https://schwaebisches-salonensemble.com";
