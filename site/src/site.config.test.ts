import { describe, expect, it } from "vitest";
import { siteConfig } from "./site.config";

describe("siteConfig", () => {
  it("is German-only with German as default locale", () => {
    expect(siteConfig.defaultLocale).toBe("de");
    expect([...siteConfig.locales]).toEqual(["de"]);
  });

  it("names the site", () => {
    expect(siteConfig.name).toBe("Schwäbisches Salonensemble");
  });
});
