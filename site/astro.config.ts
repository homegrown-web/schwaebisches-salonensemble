import { defineConfig, fontProviders } from "astro/config";
import { securityHeaders } from "./src/build/headers";
import { siteConfig, siteOrigin } from "./src/site.config";

const PLAYFAIR = "@fontsource-variable/playfair-display";
const JOST = "@fontsource/jost";

// Unicode ranges of the Fontsource subsets the font files come from.
const LATIN =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT =
  "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";

interface FontVariant {
  src: [string];
  weight: string;
  style: "normal" | "italic";
  unicodeRange: [string];
}

/**
 * Two @font-face rules (latin, latin-ext) for the Fontsource files
 * `<pkg>/files/<family>-<subset>-<suffix>.woff2`.
 */
function variants(
  pkg: string,
  family: string,
  suffix: string,
  weight: string,
  style: FontVariant["style"],
): [FontVariant, FontVariant] {
  const face = (subset: string, unicodeRange: string): FontVariant => ({
    src: [`${pkg}/files/${family}-${subset}-${suffix}.woff2`],
    weight,
    style,
    unicodeRange: [unicodeRange],
  });
  return [face("latin", LATIN), face("latin-ext", LATIN_EXT)];
}

// Fully static output; Cloudflare serves `dist` as Workers Static Assets
// (see wrangler.jsonc). No adapter.
export default defineConfig({
  output: "static",
  site: siteOrigin,
  integrations: [securityHeaders()],
  i18n: {
    defaultLocale: siteConfig.defaultLocale,
    locales: [...siteConfig.locales],
    routing: { prefixDefaultLocale: false },
  },
  // Font files come from the Fontsource packages (dependencies, OFL-1.1) and
  // are served from our own origin; nothing is downloaded at build time or
  // by visitors.
  // Weights and styles as used by the binding design (design/salonensemble).
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Playfair Display",
      cssVariable: "--font-display",
      fallbacks: ["serif"],
      options: {
        // Variable font with a weight axis; the weight in use is the token
        // --font-weight-display (#151).
        variants: [
          ...variants(PLAYFAIR, "playfair-display", "wght-normal", "400 900", "normal"),
          ...variants(PLAYFAIR, "playfair-display", "wght-italic", "400 900", "italic"),
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: "Jost",
      cssVariable: "--font-body",
      fallbacks: ["system-ui", "sans-serif"],
      options: {
        variants: [
          ...variants(JOST, "jost", "400-normal", "400", "normal"),
          ...variants(JOST, "jost", "500-normal", "500", "normal"),
          ...variants(JOST, "jost", "400-italic", "400", "italic"),
        ],
      },
    },
  ],
});
