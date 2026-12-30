import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkBudgets } from "./check-budgets.mjs";

const KiB = 1024;
const MiB = 1024 * KiB;

let dist: string;

function put(relative: string, bytes: number) {
  const target = join(dist, relative);
  mkdirSync(join(target, ".."), { recursive: true });
  writeFileSync(target, Buffer.alloc(bytes, 97));
}

beforeEach(() => {
  dist = mkdtempSync(join(tmpdir(), "budgets-"));
  put("index.html", 1 * KiB);
});
afterEach(() => rmSync(dist, { recursive: true, force: true }));

describe("checkBudgets", () => {
  it("returns no violations for a small valid dist", () => {
    put("_astro/app.js", 2 * KiB);
    put("_astro/font.woff2", 40 * KiB);
    put("hero.webp", 1 * MiB);
    expect(checkBudgets(dist)).toEqual([]);
  });

  it("returns no violations for an empty-JS dist", () => {
    expect(checkBudgets(dist)).toEqual([]);
  });

  it("sums JS across files and allows exactly 30 KiB", () => {
    put("_astro/a.js", 15 * KiB);
    put("_astro/b.js", 15 * KiB);
    expect(checkBudgets(dist)).toEqual([]);
  });

  it("flags total JS above 30 KiB even when each file is small", () => {
    put("_astro/a.js", 16 * KiB);
    put("_astro/b.js", 16 * KiB);
    expect(checkBudgets(dist).length).toBeGreaterThan(0);
  });

  it.each(["big.jpg", "big.png", "big.webp", "big.avif"])("flags image %s above 5 MiB", (name) => {
    put(name, 5 * MiB + 1);
    const violations = checkBudgets(dist);
    expect(violations.length).toBeGreaterThan(0);
    expect(violations.join("\n")).toContain(name);
  });

  it("allows an image of exactly 5 MiB", () => {
    put("ok.jpg", 5 * MiB);
    expect(checkBudgets(dist)).toEqual([]);
  });

  it.each(["track.wav", "clip.mp4", "clip.webm", "clip.mov"])("flags %s", (name) => {
    put(`media/${name}`, 10);
    const violations = checkBudgets(dist);
    expect(violations.length).toBeGreaterThan(0);
    expect(violations.join("\n")).toContain(name);
  });

  it("reports every broken budget", () => {
    put("a.js", 31 * KiB);
    put("big.jpg", 5 * MiB + 1);
    put("x.wav", 10);
    expect(checkBudgets(dist).length).toBeGreaterThanOrEqual(3);
  });
});
