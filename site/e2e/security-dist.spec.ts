import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { dist } from "./support/built-pages";
import {
  expectSecurityHeaders,
  expectSecurityTxt,
  headerRules,
  headersOfEveryPath,
} from "./support/security";

test("every path gets the documented security headers, each from one rule only (#201 AC1)", () => {
  expectSecurityHeaders(headersOfEveryPath(), "/*");
  // Cloudflare joins the values when two matching rules set the same header.
  const names = headerRules().flatMap((rule) => rule.headers.map(([name]) => name));
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
});

test("noindex is set for workers.dev hosts only (#201 AC1)", () => {
  const rules = headerRules().filter((r) => r.headers.some(([name]) => name === "x-robots-tag"));
  expect(rules).toHaveLength(1);
  expect(rules[0]!.pattern).toMatch(/^https:\/\/[^/]+\.workers\.dev\/\*$/);
  expect(Object.fromEntries(rules[0]!.headers)["x-robots-tag"]).toBe("noindex");
});

test("no line of _headers exceeds the 2,000 characters Cloudflare reads (#201 AC1)", () => {
  // Cloudflare drops a longer line without failing the deploy; the CSP grows
  // with every inline script.
  for (const line of readFileSync(join(dist, "_headers"), "utf8").split(/\r?\n/)) {
    expect(line.length, line.slice(0, 60)).toBeLessThanOrEqual(2000);
  }
});

test("the Permissions-Policy leaves the YouTube player what it is allowed to use (#201 AC2)", () => {
  const policy = headersOfEveryPath()["permissions-policy"] ?? "";
  expect(policy).toMatch(/\S/);
  // The features the click-to-load iframe requests in its `allow` attribute.
  for (const feature of ["autoplay", "encrypted-media", "picture-in-picture", "fullscreen"]) {
    expect(policy).not.toMatch(new RegExp(`(^|[,\\s])${feature}=(\\(\\s*(self)?\\s*\\)|self)`));
  }
});

test("security.txt names the approved contact and one expiry date less than a year away (#201 AC3)", () => {
  expectSecurityTxt(readFileSync(join(dist, ".well-known/security.txt"), "utf8"));
});
