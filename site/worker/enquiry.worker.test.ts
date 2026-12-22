import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";

const URL_ENQUIRY = "https://example.test/api/enquiry";

describe("enquiry endpoint in workerd", () => {
  it("answers GET with 405 and Allow: POST (AC6)", async () => {
    const response = await SELF.fetch(URL_ENQUIRY);
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
  });

  it("answers an oversized POST with 413 (AC4)", async () => {
    const response = await SELF.fetch(URL_ENQUIRY, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: `message=${"x".repeat(200_000)}`,
    });
    expect(response.status).toBe(413);
  });

  it("answers an invalid POST that accepts JSON with 400 (AC2)", async () => {
    const response = await SELF.fetch(URL_ENQUIRY, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        accept: "application/json",
      },
      body: new URLSearchParams({ kind: "short", contact: "nope" }).toString(),
    });
    expect(response.status).toBe(400);
    expect(await response.text()).toContain("contact");
  });
});
