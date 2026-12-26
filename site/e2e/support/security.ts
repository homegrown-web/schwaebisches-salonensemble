import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { dist } from "./built-pages";

// The security headers and security.txt of issue #201, shared by the checks
// of the build (security-dist.spec.ts, csp.spec.ts) and of the deployed site
// (smoke/security.spec.ts).

export interface HeaderRule {
  /** URL pattern of Cloudflare's `_headers` file. */
  pattern: string;
  /** Header names in lower case. */
  headers: [name: string, value: string][];
}

/** The rules of the built `_headers` file. */
export function headerRules(): HeaderRule[] {
  const rules: HeaderRule[] = [];
  for (const line of readFileSync(join(dist, "_headers"), "utf8").split(/\r?\n/)) {
    if (line.trim() === "" || line.trim().startsWith("#")) continue;
    if (/^\S/.test(line)) {
      rules.push({ pattern: line.trim(), headers: [] });
      continue;
    }
    const colon = line.indexOf(":");
    const rule = rules.at(-1);
    if (!rule || colon < 0) throw new Error(`_headers: unexpected line "${line}"`);
    rule.headers.push([line.slice(0, colon).trim().toLowerCase(), line.slice(colon + 1).trim()]);
  }
  return rules;
}

/** The headers the build sets on every path, by lower-case name. */
export function headersOfEveryPath(): Record<string, string> {
  const rule = headerRules().find((r) => r.pattern === "/*");
  if (!rule) throw new Error("_headers has no rule for /*");
  return Object.fromEntries(rule.headers);
}

/** Asserts the documented headers (docs/reference.md, Security details). */
export function expectSecurityHeaders(headers: Record<string, string>, where: string): void {
  const value = (name: string) => headers[name] ?? "";
  expect(value("content-security-policy"), where).toMatch(/(^|;)\s*frame-ancestors 'none'\s*(;|$)/);
  // Owner's decision: one year, this host only.
  expect(value("strict-transport-security"), where).toMatch(/^max-age=31536000;?$/);
  expect(value("x-content-type-options"), where).toBe("nosniff");
  // YouTube's player refuses to play without the origin.
  expect(value("referrer-policy"), where).toBe("strict-origin-when-cross-origin");
  expect(value("permissions-policy"), where).toMatch(/\S/);
}

const CONTACT =
  "https://github.com/homegrown-web/schwaebisches-salonensemble/security/advisories/new";

/**
 * Asserts the contact and the one expiry date of a security.txt (RFC 9116),
 * in the future and less than a year away. Returns the expiry date.
 */
export function expectSecurityTxt(text: string): Date {
  const values = (name: string) =>
    text
      .split(/\r?\n/)
      .filter((line) => line.toLowerCase().startsWith(`${name}:`))
      .map((line) => line.slice(name.length + 1).trim());
  expect(values("contact")).toEqual([CONTACT]);
  const [expires = "", ...more] = values("expires");
  expect(more, "exactly one Expires field").toEqual([]);
  // RFC 9116 asks for an RFC 3339 date and time.
  expect(expires).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/i);
  const date = new Date(expires);
  const nextYear = new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  expect(date.getTime(), "expiry date in the future").toBeGreaterThan(Date.now());
  expect(date.getTime(), "expiry date less than a year away").toBeLessThan(nextYear.getTime());
  return date;
}
