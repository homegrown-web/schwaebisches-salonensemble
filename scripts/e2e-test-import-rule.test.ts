import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

// Issue #101 (AC8), as decided in #97 (ADR 0009): browser specs must take
// `test` from site/e2e/support/test.ts, so the viewport guard runs for every
// test. ESLint's core rule `no-restricted-imports` forbids importing `test`
// from "@playwright/test" in site/e2e/**/*.spec.ts, except in the Files specs.

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const eslint = new ESLint({ cwd: repoRoot });

const fromPlaywright = 'import { test } from "@playwright/test";\n\ntest("x", () => {});\n';

/** The errors `no-restricted-imports` reports for `code` at `file` (relative to the repo). */
async function restrictedImportErrors(code: string, file: string): Promise<string[]> {
  const filePath = `${repoRoot}/${file}`;
  expect(await eslint.isPathIgnored(filePath), `${file} is linted`).toBe(false);
  const [result] = await eslint.lintText(code, { filePath });
  expect(result, file).toBeDefined();
  expect(result!.fatalErrorCount, `${file} parses`).toBe(0);
  return result!.messages
    .filter((m) => m.ruleId === "no-restricted-imports" && m.severity === 2)
    .map((m) => m.message);
}

describe("test comes from support/test.ts in browser specs (#101 AC8)", () => {
  it("importing test from @playwright/test in a browser spec is an error (#101 AC8)", async () => {
    expect(await restrictedImportErrors(fromPlaywright, "site/e2e/foo.spec.ts")).not.toEqual([]);
    expect(
      await restrictedImportErrors(
        'import { expect, test } from "@playwright/test";\n\ntest("x", () => expect(1).toBe(1));\n',
        "site/e2e/foo.spec.ts",
      ),
    ).not.toEqual([]);
  });

  it("Files specs may import test from @playwright/test (#101 AC8)", async () => {
    for (const file of [
      "site/e2e/foo-dist.spec.ts",
      "site/e2e/foo-source.spec.ts",
      "site/e2e/axe-source.spec.ts",
    ]) {
      expect(await restrictedImportErrors(fromPlaywright, file), file).toEqual([]);
    }
  });

  it("support, deployed, smoke and fixture files may import test from @playwright/test (#101 AC8)", async () => {
    for (const file of [
      "site/e2e/support/x.ts",
      "site/e2e/deployed/x.spec.ts",
      "site/e2e/smoke/x.spec.ts",
      "site/e2e/fixtures/x/x.spec.ts",
    ]) {
      expect(await restrictedImportErrors(fromPlaywright, file), file).toEqual([]);
    }
  });

  it("a browser spec may import types from @playwright/test (#101 AC8)", async () => {
    expect(
      await restrictedImportErrors(
        'import type { Page } from "@playwright/test";\n\nexport const f = (p: Page) => p;\n',
        "site/e2e/foo.spec.ts",
      ),
    ).toEqual([]);
  });

  it("a browser spec may import test from support/test.ts (#101 AC8)", async () => {
    expect(
      await restrictedImportErrors(
        'import { test } from "./support/test";\n\ntest("x", () => {});\n',
        "site/e2e/foo.spec.ts",
      ),
    ).toEqual([]);
  });
});
