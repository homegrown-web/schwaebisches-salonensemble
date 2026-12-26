import { describe, expect, it } from "vitest";
import { fillProviderTokens, providerFrom } from "./provider";

// Invented values only; real provider data never appears in tests (#160, #220).
const invented = {
  PROVIDER_NAME: "Erika Testfrau",
  PROVIDER_STREET: "Erfundene Gasse 99",
  PROVIDER_CITY: "00000 Nirgendwo",
  PROVIDER_TAX_ID: "DE-ERFUNDEN-42",
};
const names = Object.keys(invented) as (keyof typeof invented)[];
const allTokens = names.map((name) => `{{${name}}}`).join("|");

describe("providerFrom in production", () => {
  it("returns the set values, and fillProviderTokens puts each in place of its token (#160 AC1, #220 AC1)", () => {
    const provider = providerFrom(invented, "production");
    expect(fillProviderTokens(`Anbieter: ${allTokens}.`, provider)).toBe(
      `Anbieter: ${invented.PROVIDER_NAME}|${invented.PROVIDER_STREET}|${invented.PROVIDER_CITY}|${invented.PROVIDER_TAX_ID}.`,
    );
  });

  for (const missing of names) {
    for (const [label, value] of [
      ["missing", undefined],
      ["empty", ""],
      ["blank", "   "],
    ] as const) {
      it(`fails naming ${missing} when it is ${label}, without printing any set value (#160 AC2, #220 AC2)`, () => {
        const env: Record<string, string | undefined> = { ...invented, [missing]: value };
        let message = "";
        expect(() => {
          try {
            providerFrom(env, "production");
          } catch (error) {
            message = error instanceof Error ? error.message : String(error);
            throw error;
          }
        }).toThrow();
        expect(message).toContain(missing);
        for (const other of names.filter((name) => name !== missing)) {
          expect(message).not.toContain(invented[other]);
        }
      });
    }
  }
});

describe("providerFrom outside production", () => {
  it("returns the same sample values whether or not real ones are set (#160 AC3, #220 AC3)", () => {
    const withValues = fillProviderTokens(allTokens, providerFrom(invented, "development"));
    const without = fillProviderTokens(allTokens, providerFrom({}, "development"));
    expect(withValues).toBe(without);
    expect(withValues).not.toContain("{{");
    for (const part of withValues.split("|")) expect(part.trim()).not.toBe("");
    for (const value of Object.values(invented)) expect(withValues).not.toContain(value);
  });
});
