import { afterEach, describe, expect, it, vi } from "vitest";
import { createLegalSchema } from "./legal";

// Invented values only, so a production schema has what it needs (#160).
function stubProvider() {
  vi.stubEnv("PROVIDER_NAME", "Erika Testfrau");
  vi.stubEnv("PROVIDER_STREET", "Erfundene Gasse 99");
  vi.stubEnv("PROVIDER_CITY", "00000 Nirgendwo");
}

const entry = (paragraph: string, title = "Titel") => ({
  draft: true,
  title,
  sections: [{ heading: "Anbieter", paragraphs: [paragraph] }],
});
const known = "{{PROVIDER_NAME}}, {{PROVIDER_STREET}}, {{PROVIDER_CITY}}";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("legal schema and provider tokens", () => {
  for (const buildEnv of ["production", "development"] as const) {
    it(`rejects an entry with an unknown token in ${buildEnv} (#160 AC4)`, () => {
      stubProvider();
      const schema = createLegalSchema(buildEnv);
      expect(schema.safeParse(entry(`${known}, {{PROVIDER_PHONE}}`)).success).toBe(false);
      expect(schema.safeParse(entry("Text", "{{UNKNOWN}}")).success).toBe(false);
    });

    it(`accepts an entry with only known tokens in ${buildEnv} (#160 AC4)`, () => {
      stubProvider();
      const result = createLegalSchema(buildEnv).safeParse(entry(known));
      expect(result.error?.issues ?? []).toEqual([]);
    });
  }
});
