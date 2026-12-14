import type { SiteConfig } from "@homegrown-web/core";

/** Identity and locales of the Salonensemble site. */
export const siteConfig = {
  name: "Schwäbisches Salonensemble",
  defaultLocale: "de",
  locales: ["de"],
} as const satisfies SiteConfig;
