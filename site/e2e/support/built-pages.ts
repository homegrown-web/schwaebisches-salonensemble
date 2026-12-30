import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

// The built pages of the a11y gate (issue #101, AC7): shared by
// a11y.spec.ts (the scans) and a11y-dist.spec.ts (the checks of `dist`).
// Moved verbatim from a11y.spec.ts.
export const dist = join(import.meta.dirname, "..", "..", "dist");

export function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? htmlFiles(full) : entry.name.endsWith(".html") ? [full] : [];
  });
}

export function toPath(file: string): string {
  const rel = relative(dist, file).split(sep).join("/");
  if (rel === "index.html") return "/";
  return "/" + rel.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
}
