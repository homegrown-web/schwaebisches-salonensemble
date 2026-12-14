import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ui } from "./i18n/ui";

const STRINGS = [
  "Seite nicht gefunden – Schwäbisches Salonensemble",
  "Seite nicht gefunden",
  "Diese Seite gibt es nicht oder nicht mehr.",
  "Zur Startseite",
  "Zum Anfrageformular",
];

describe("404 page strings (AC7)", () => {
  it("ui.de.notFound holds the approved strings", () => {
    const values = Object.values(ui.de.notFound);
    for (const s of STRINGS) expect(values).toContain(s);
  });

  it("404.astro contains none of them literally", () => {
    const src = readFileSync(new URL("./pages/404.astro", import.meta.url), "utf8");
    for (const s of STRINGS) expect(src).not.toContain(s);
  });
});
