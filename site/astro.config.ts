import { defineConfig } from "astro/config";

// Fully static output; Cloudflare serves `dist` as Workers Static Assets
// (see wrangler.jsonc). No adapter.
export default defineConfig({
  output: "static",
});
