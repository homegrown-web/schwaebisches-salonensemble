import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { fillProviderTokens, providerFrom } from "../src/build/provider";
import { readEntry } from "../tests/content";

// The e2e build is never production, so provider tokens hold the sample
// values (#160). Files are read inside the test.
const readDist = (file: string) =>
  readFileSync(resolve(import.meta.dirname, "../dist", file), "utf8");

const stripTags = (html: string) => {
  let previous: string;
  let current = html;
  do {
    previous = current;
    current = current.replace(/<[^>]*>/g, "");
  } while (current !== previous);
  return current;
};

const decode = (html: string) =>
  stripTags(html)
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const normalise = (text: string) => text.replace(/\s+/g, " ").trim();

type Block = { tag: "h2" | "p"; text: string };
type Section = { heading?: string; paragraphs: string[] };

test("dist/datenschutz/index.html shows every section of the entry under its h2, in entry order (#161 AC1)", () => {
  const entry = readEntry(resolve(import.meta.dirname, "../src/content/legal/de/datenschutz.yaml"));
  const sections = entry["sections"] as Section[];
  // The criterion is about sections with headings; an entry without any
  // would make the check below vacuous.
  expect(sections.filter((section) => section.heading).length).toBeGreaterThan(0);

  const sample = providerFrom({}, "development");
  const expected: Block[] = sections.flatMap((section) => [
    ...(section.heading ? [{ tag: "h2" as const, text: normalise(section.heading) }] : []),
    ...section.paragraphs.map((paragraph) => ({
      tag: "p" as const,
      text: normalise(fillProviderTokens(paragraph, sample)),
    })),
  ]);

  const html = readDist("datenschutz/index.html");
  const main = html.slice(html.indexOf("<main"), html.lastIndexOf("</main>"));
  const actual: Block[] = [...main.matchAll(/<(h2|p)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((match) => ({
    tag: match[1] as Block["tag"],
    text: decode(match[2] ?? ""),
  }));

  // Each heading is an h2 followed directly by its section's paragraphs, and
  // the sections follow one another in entry order.
  const start = actual.findIndex(
    (block) => block.tag === expected[0]?.tag && block.text === expected[0]?.text,
  );
  expect(start, "first block of the entry in <main>").toBeGreaterThanOrEqual(0);
  expect(actual.slice(start, start + expected.length)).toEqual(expected);
});
