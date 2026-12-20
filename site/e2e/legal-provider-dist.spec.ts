import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { fillProviderTokens, providerFrom } from "../src/build/provider";

// The e2e build is never production, so the legal pages show the sample
// provider values (#160 AC3). Files are read inside the tests.
const read = (file: string) => readFileSync(resolve(import.meta.dirname, "../dist", file), "utf8");

const decode = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/\s+/g, " ");

for (const file of ["impressum/index.html", "datenschutz/index.html"]) {
  test(`dist/${file} shows the sample provider values and no token (#160 AC3)`, () => {
    const html = read(file);
    const main = decode(html.slice(html.indexOf("<main"), html.lastIndexOf("</main>")));
    expect(main).not.toContain("{{");
    const sample = providerFrom({}, "development");
    for (const token of ["{{PROVIDER_NAME}}", "{{PROVIDER_STREET}}", "{{PROVIDER_CITY}}"]) {
      expect(main).toContain(fillProviderTokens(token, sample).replace(/\s+/g, " "));
    }
  });
}
