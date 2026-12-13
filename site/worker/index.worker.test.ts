import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";

const METHODS = ["GET", "POST", "PUT", "DELETE"];

describe("worker in workerd", () => {
  describe.each(["/api/", "/api/contact", "/oauth/", "/oauth/callback"])("%s", (path) => {
    it.each(METHODS)("answers %s with 501 and no body", async (method) => {
      const response = await SELF.fetch(`https://example.test${path}`, { method });
      expect(response.status).toBe(501);
      expect(await response.text()).toBe("");
    });
  });
});
