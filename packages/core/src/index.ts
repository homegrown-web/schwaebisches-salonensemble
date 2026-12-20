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

export { DesignSyncError } from "./design-system/error.ts";
export { colourTokens, otherTokens, isColour } from "./design-system/tokens.ts";
export type { ColourToken, Token } from "./design-system/tokens.ts";
export { extractElement, findElement } from "./design-system/extract.ts";
export type { FoundElement } from "./design-system/extract.ts";
export { imageResolver, sourceStem } from "./design-system/assets.ts";
export type { AssetRecord } from "./design-system/assets.ts";
export { cardMarker, renderPreview } from "./design-system/preview.ts";
export type { Card, PreviewInput } from "./design-system/preview.ts";
export { generateDesignSystem } from "./design-system/generate.ts";
export type {
  ComponentSpec,
  DesignSystemFiles,
  DesignSystemInput,
  TypeGroup,
  TypeStyle,
} from "./design-system/generate.ts";
export { assetKey, markSyncedFromCode } from "./design-system/index-file.ts";
export type { Change, Upload } from "./design-system/index-file.ts";
