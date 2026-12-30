import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { fillProviderTokens, providerFrom } from "../src/build/provider";
import { removeAll } from "../tests/visible-text";

// The e2e build is never production, so the legal pages show the sample
// provider values (#160 AC3, #220 AC3). Files are read inside the tests.
const read = (file: string) => readFileSync(resolve(import.meta.dirname, "../dist", file), "utf8");

const decode = (html: string) =>
  removeAll(html, /<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");

const address = ["{{PROVIDER_NAME}}", "{{PROVIDER_STREET}}", "{{PROVIDER_CITY}}"];
// The tax ID belongs on the imprint only (#220).
const pages = [
  { file: "impressum/index.html", tokens: [...address, "{{PROVIDER_TAX_ID}}"] },
  { file: "datenschutz/index.html", tokens: address },
];

for (const { file, tokens } of pages) {
  test(`dist/${file} shows the sample provider values and no token (#160 AC3, #220 AC3)`, () => {
    const html = read(file);
    const main = decode(html.slice(html.indexOf("<main"), html.lastIndexOf("</main>")));
    expect(main).not.toContain("{{");
    const sample = providerFrom({}, "development");
    for (const token of tokens) {
      expect(main).toContain(fillProviderTokens(token, sample).replace(/\s+/g, " "));
    }
  });
}
