import { getCollection } from "astro:content";
import type { APIRoute } from "astro";
import { pageUrl } from "../seo/metadata";

/** Sitemap of the indexable pages: one URL per entry of the `pages` collection (#200). */
export const GET: APIRoute = async () => {
  const urls = (await getCollection("pages")).map(({ id }) => pageUrl(id)).sort();
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((url) => `  <url><loc>${url}</loc></url>`),
    "</urlset>",
    "",
  ].join("\n");
  return new Response(xml, { headers: { "content-type": "application/xml" } });
};
