import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(css|astro|svelte)$/.test(name) ? [path] : [];
  });
}

describe("font sizes", () => {
  it("no font-size declaration uses px", () => {
    const offenders: string[] = [];
    for (const file of files(root)) {
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(/font-size\s*:\s*([^;}]*)/g)) {
        if (/\d(\.\d+)?px/.test(m[1]!)) offenders.push(`${file}: font-size: ${m[1]!.trim()}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
