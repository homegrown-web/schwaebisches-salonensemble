import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { headersFile } from "./headers";

const hash = (script: string) =>
  `'sha256-${createHash("sha256").update(script, "utf8").digest("base64")}'`;

/** The sources of the CSP's `script-src` in a `_headers` text. */
function scriptSources(file: string): string[] {
  const csp = /^\s+Content-Security-Policy:(.*)$/im.exec(file)?.[1] ?? "";
  const directive = csp
    .split(";")
    .map((d) => d.trim().split(/\s+/))
    .find(([name]) => name === "script-src");
  return directive?.slice(1) ?? [];
}

describe("headersFile allows the inline scripts of the build, and no others (#201 AC2)", () => {
  it("lists the hash of every inline script of every page once, byte for byte", () => {
    const classic = '\n  document.title = "Schwäbisch";\n';
    const module = "let a=1;a<2&&a++";
    const sources = scriptSources(
      headersFile([
        `<main></main><script>${classic}</script><script type="module">${module}</script>`,
        `<script>${classic}</script>`,
      ]),
    );
    expect(sources.filter((s) => s.startsWith("'sha256-")).sort()).toEqual(
      [hash(classic), hash(module)].sort(),
    );
  });

  it("allows no inline script when the pages have only external ones", () => {
    const sources = scriptSources(
      headersFile(['<script type="module" src="/_astro/form.js"></script>']),
    );
    expect(sources).toContain("'self'");
    expect(sources.filter((s) => /^'(sha\d+-|nonce-|unsafe-)/.test(s))).toEqual([]);
  });
});
