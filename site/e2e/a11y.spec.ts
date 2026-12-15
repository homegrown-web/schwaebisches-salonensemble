import { expect, test } from "@playwright/test";
import { existsSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { expectNoAxeViolations } from "./support/axe";

// The page gate: every built page in every locale, in its initial state.
// States after an interaction are scanned in their section's spec.
const dist = join(import.meta.dirname, "..", "dist");

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? htmlFiles(full) : entry.name.endsWith(".html") ? [full] : [];
  });
}

function toPath(file: string): string {
  const rel = relative(dist, file).split(sep).join("/");
  if (rel === "index.html") return "/";
  return "/" + rel.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
}

if (!existsSync(dist)) {
  test("built site exists for the a11y gate (AC4)", { tag: "@a11y" }, () => {
    expect(existsSync(dist), `no build at ${dist}; run "pnpm build" first`).toBe(true);
  });
} else {
  const paths = htmlFiles(dist).map(toPath).sort();

  test("the a11y gate includes the start page (AC4)", { tag: "@a11y" }, () => {
    expect(paths).toContain("/");
  });

  for (const path of paths) {
    test(
      `${path} has no critical or serious axe violations (AC4)`,
      { tag: "@a11y" },
      async ({ page }) => {
        await page.goto(path);
        await expectNoAxeViolations(page);
      },
    );
  }
}
