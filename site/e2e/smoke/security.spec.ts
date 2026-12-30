import { expect, test } from "@playwright/test";
import { expectSecurityHeaders, expectSecurityTxt } from "../support/security";

// Read-only checks of the security headers and security.txt (issue #201), on
// the dev site (project `deployed`) and on production (project `smoke`).

const SECURITY_TXT = "/.well-known/security.txt";
const DAY = 24 * 60 * 60 * 1000;

test("pages, the 404 page and files carry the security headers; only the dev site is noindex (#201 AC1, AC4)", async ({
  request,
}, testInfo) => {
  for (const path of ["/", "/smoke-check-missing-page/", SECURITY_TXT]) {
    const headers = (await request.get(path)).headers();
    expectSecurityHeaders(headers, path);
    expect(headers["x-robots-tag"], path).toBe(
      testInfo.project.name === "deployed" ? "noindex" : undefined,
    );
  }
});

test("security.txt is served as text with contact and expiry date, at least 30 days before it expires (#201 AC3, AC4, AC5)", async ({
  request,
}) => {
  const response = await request.get(SECURITY_TXT);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toMatch(/^text\/plain\b/);
  const expires = expectSecurityTxt(await response.text());
  expect(
    (expires.getTime() - Date.now()) / DAY,
    `Renew security.txt: ${SECURITY_TXT} expires on ${expires.toISOString().slice(0, 10)}. ` +
      "Check the contact and set a new Expires date less than a year away.",
  ).toBeGreaterThanOrEqual(30);
});
