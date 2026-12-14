// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

/** Identity and locales of one site. Each site exports one of these. */
export interface SiteConfig {
  /** Name of the site, used as the document title. */
  readonly name: string;
  /** Locale served at `/`, e.g. "de". */
  readonly defaultLocale: string;
  /** All locales, default included. Others live under `/<locale>/`. */
  readonly locales: readonly string[];
}

export * from "./enquiry/index";
