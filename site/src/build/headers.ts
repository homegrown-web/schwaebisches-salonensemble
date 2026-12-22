import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

const INLINE_SCRIPT = /<script(?![^>]*\ssrc\s*=)[^>]*>([\s\S]*?)<\/script\s*>/gi;

/** CSP sources (`'sha256-…'`) of every inline script in `pages`, each once. */
function inlineScriptHashes(pages: readonly string[]): string[] {
  const hashes = pages.flatMap((html) =>
    [...html.matchAll(INLINE_SCRIPT)].map(
      ([, code = ""]) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`,
    ),
  );
  return [...new Set(hashes)].sort();
}

/**
 * Cloudflare's `_headers` file for the built site (docs/reference.md, Security
 * details). `pages` is the HTML of every built page: the CSP allows its inline
 * scripts by hash, computed here because Astro generates some of them.
 */
export function headersFile(pages: readonly string[]): string {
  const csp = [
    "default-src 'none'",
    ["script-src 'self'", ...inlineScriptHashes(pages)].join(" "),
    // Inline: design tokens, font faces and the focal points of the photos (#51).
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self'",
    "font-src 'self'",
    "media-src 'self'",
    "connect-src 'self'",
    "frame-src https://www.youtube-nocookie.com",
    "form-action 'self'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join("; ");

  return `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), geolocation=(), microphone=(), payment=(), usb=()

https://:worker.:account.workers.dev/*
  X-Robots-Tag: noindex
`;
}

/** Writes `_headers` into the build output, after every page is built. */
export function securityHeaders(): AstroIntegration {
  return {
    name: "security-headers",
    hooks: {
      "astro:build:done": ({ dir }) => {
        const dist = fileURLToPath(dir);
        const pages = readdirSync(dist, { recursive: true, encoding: "utf8" })
          .filter((file) => file.endsWith(".html"))
          .map((file) => readFileSync(join(dist, file), "utf8"));
        writeFileSync(join(dist, "_headers"), headersFile(pages));
      },
    },
  };
}
