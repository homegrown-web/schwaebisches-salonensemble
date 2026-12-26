import { describe, expect, it } from "vitest";
import { splitLinks } from "./links";

type Part = { text: string } | { email: string } | { url: string };

/** The visible string of a part, whatever its kind. */
function value(part: Part): string {
  if ("url" in part) return part.url;
  if ("email" in part) return part.email;
  return part.text;
}

/**
 * Merges neighbouring text parts, so the tests do not depend on how the
 * splitter happens to cut plain text between two addresses.
 */
function normalise(parts: readonly Part[]): Part[] {
  const out: Part[] = [];
  for (const part of parts) {
    const last = out.at(-1);
    if ("text" in part && last && "text" in last) {
      out[out.length - 1] = { text: last.text + part.text };
    } else if (!("text" in part) || part.text !== "") {
      out.push(part);
    }
  }
  return out;
}

function split(text: string): Part[] {
  return normalise(splitLinks(text) as Part[]);
}

describe("splitLinks", () => {
  it("returns web addresses, e-mail addresses and text in order, each address whole, joining back to the paragraph (AC1)", () => {
    const paragraph =
      "Siehe https://www.example.org/de/privacy.html?lang=de#top und " +
      "http://example.net/form, Fragen an info@example.com; Ende.";

    const parts = split(paragraph);

    expect(parts).toEqual([
      { text: "Siehe " },
      { url: "https://www.example.org/de/privacy.html?lang=de#top" },
      { text: " und " },
      { url: "http://example.net/form" },
      { text: ", Fragen an " },
      { email: "info@example.com" },
      { text: "; Ende." },
    ]);
    expect(parts.map(value).join("")).toBe(paragraph);
  });

  it.each([".", ",", ";", ":", "!", "?", ")"])(
    "keeps %s right after a web address as text (AC1)",
    (mark) => {
      const paragraph = `(Formular: https://example.org/form${mark} Danke`;

      const parts = split(paragraph);

      expect(parts).toEqual([
        { text: "(Formular: " },
        { url: "https://example.org/form" },
        { text: `${mark} Danke` },
      ]);
      expect(parts.map(value).join("")).toBe(paragraph);
    },
  );

  it("returns a paragraph without addresses as a single text part (AC2)", () => {
    const paragraph = "Verantwortlich ist der Verein, Musterstraße 1.";

    expect(splitLinks(paragraph)).toEqual([{ text: paragraph }]);
  });
});
