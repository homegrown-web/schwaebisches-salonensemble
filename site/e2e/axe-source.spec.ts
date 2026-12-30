import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { expect, test } from "@playwright/test";

const e2e = import.meta.dirname;
// The helper's own self-test calls it without @a11y on purpose (AC5 guard).
const HELPER_SELF_TEST = "axe-helper.spec.ts";

function specFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "support" ? [] : specFiles(full);
    return entry.name.endsWith(".spec.ts") ? [full] : [];
  });
}

const name = (file: string) => relative(e2e, file).split(sep).join("/");

test("no spec builds an axe scan itself; only site/e2e/support/ uses axe (AC2)", () => {
  const offenders = specFiles(e2e)
    // This spec names the patterns it looks for.
    .filter((file) => file !== import.meta.filename)
    .filter((file) => /@axe-core\/|axe-core|AxeBuilder/.test(readFileSync(file, "utf8")))
    .map(name);
  expect(offenders).toEqual([]);
});

test("every test that calls the axe helper carries the a11y tag (AC5)", () => {
  const header = /\btest(?:\.describe)?(?:\.(?:only|skip|fixme|fail|serial|parallel))*\(/g;
  const untagged: string[] = [];
  let calls = 0;
  for (const file of specFiles(e2e)) {
    if (name(file) === HELPER_SELF_TEST) continue;
    const source = readFileSync(file, "utf8");
    // Headers: from `test(` / `test.describe(` to the start of the body.
    const headers = [...source.matchAll(header)].map((m) => {
      const start = m.index;
      const body = source.slice(start).search(/=>|\bfunction\b/);
      return {
        start,
        text: source.slice(start, body < 0 ? undefined : start + body),
        describe: m[0].includes("describe"),
      };
    });
    for (const call of source.matchAll(/\bexpectNoAxeViolations\(/g)) {
      calls++;
      const before = headers.filter((h) => h.start < call.index);
      const ownTest = before.filter((h) => !h.describe).at(-1);
      const tagged =
        (ownTest?.text.includes("@a11y") ?? false) ||
        before.some((h) => h.describe && h.text.includes("@a11y"));
      if (!tagged) untagged.push(`${name(file)}: ${ownTest?.text.trim() ?? "(outside a test)"}`);
    }
  }
  expect(calls, "the a11y gate calls the helper").toBeGreaterThan(0);
  expect(untagged).toEqual([]);
});
