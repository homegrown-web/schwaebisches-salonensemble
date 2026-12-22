import type { APIRoute } from "astro";
import { siteOrigin } from "../site.config";

/**
 * Allows crawling everywhere: pages kept out of search say `noindex`
 * themselves, which a crawler only sees if it may fetch them (#200).
 */
export const GET: APIRoute = () =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${siteOrigin}/sitemap.xml\n`, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
