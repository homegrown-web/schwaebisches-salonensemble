import { defineConfig, fontProviders } from "astro/config";
import { siteConfig } from "./src/site.config";

// Fully static output; Cloudflare serves `dist` as Workers Static Assets
// (see wrangler.jsonc). No adapter.
export default defineConfig({
  output: "static",
  i18n: {
    defaultLocale: siteConfig.defaultLocale,
    locales: [...siteConfig.locales],
    routing: { prefixDefaultLocale: false },
  },
  // Downloaded from Google Fonts at build time and served from our own
  // origin; visitors never contact Google. Weights and styles as used by the
  // binding design (design/salonensemble).
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Bodoni Moda",
      cssVariable: "--font-display",
      weights: ["400"],
      styles: ["normal", "italic"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Jost",
      cssVariable: "--font-body",
      weights: ["400", "500"],
      styles: ["normal", "italic"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["system-ui", "sans-serif"],
    },
  ],
});
