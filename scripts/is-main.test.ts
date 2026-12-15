import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isMain } from "./is-main.mjs";

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const CLI_SCRIPTS = [
  "guard-command.mjs",
  "check-test-lock.mjs",
  "check-budgets.mjs",
  "check-licenses.mjs",
];

let dir: string;
let link: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "is-main-"));
  link = join(dir, "scripts");
  symlinkSync(scriptsDir, link, "dir");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("isMain compares real paths (AC3, AC4)", () => {
  const real = join(scriptsDir, "check-budgets.mjs");

  it("is true when entry is the module's own path (AC3)", () => {
    expect(isMain(pathToFileURL(real).href, real)).toBe(true);
  });

  it("is true when entry reaches the module through a symlinked directory (AC3)", () => {
    const viaLink = join(link, "check-budgets.mjs");
    expect(realpathSync(viaLink)).toBe(realpathSync(real));
    expect(isMain(pathToFileURL(real).href, viaLink)).toBe(true);
  });

  it("is false for another file (AC3)", () => {
    expect(isMain(pathToFileURL(real).href, join(scriptsDir, "guard-command.mjs"))).toBe(false);
  });

  it("is false for a different file with the same name (AC3)", () => {
    const other = join(dir, "other");
    mkdirSync(other);
    const copy = join(other, "check-budgets.mjs");
    writeFileSync(copy, "");
    expect(isMain(pathToFileURL(real).href, copy)).toBe(false);
  });

  it("is false when entry is missing or cannot be resolved (AC3)", () => {
    expect(isMain(pathToFileURL(real).href, undefined)).toBe(false);
    expect(isMain(pathToFileURL(real).href, join(dir, "does-not-exist.mjs"))).toBe(false);
  });
});

describe("importing a CLI script does not run its CLI part (AC3)", () => {
  it.each(CLI_SCRIPTS)("%s prints nothing and exits 0 when imported (AC3)", (name) => {
    const url = pathToFileURL(join(scriptsDir, name)).href;
    const result = spawnSync(
      "node",
      ["--input-type=module", "-e", `await import(${JSON.stringify(url)});`],
      { encoding: "utf8", input: "", cwd: dir },
    );
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
  });
});

describe("every CLI script decides through the shared helper (AC4)", () => {
  it.each(CLI_SCRIPTS)("%s imports isMain from is-main.mjs (AC4)", (name) => {
    const source = readFileSync(join(scriptsDir, name), "utf8");
    expect(source).toMatch(/import\s*\{[^}]*\bisMain\b[^}]*\}\s*from\s*["']\.\/is-main\.mjs["']/);
    expect(source).not.toMatch(/fileURLToPath\(import\.meta\.url\)\s*===\s*argv/);
  });
});
