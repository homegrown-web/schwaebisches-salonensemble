import { describe, expect, it } from "vitest";
import config from "./astro.config";

describe("astro config i18n (AC8)", () => {
  it("routes German at / without a locale prefix", () => {
    expect(config.i18n?.defaultLocale).toBe("de");
    expect(config.i18n?.locales).toEqual(["de"]);
    expect(config.i18n?.routing).toMatchObject({ prefixDefaultLocale: false });
  });
});
