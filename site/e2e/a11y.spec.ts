import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { a11yExceptions } from "../tests/a11y-exceptions";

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

test("@a11y every built page has no critical or serious axe violations", async ({ page }) => {
  const paths = htmlFiles(dist).map(toPath);
  expect(paths).toContain("/");

  for (const path of paths) {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    const blocking = violations.filter(
      (v) =>
        (v.impact === "critical" || v.impact === "serious") &&
        !a11yExceptions.some((e) => e.rule === v.id && e.page === path),
    );
    expect(blocking, `axe violations on ${path}`).toEqual([]);
  }
});
