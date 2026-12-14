import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const raw = readFileSync(new URL("./wrangler.jsonc", import.meta.url), "utf8");
const config = JSON.parse(raw) as {
  name: string;
  assets?: { run_worker_first?: unknown; not_found_handling?: unknown };
  env?: Record<string, { name?: string }>;
};

describe("wrangler.jsonc", () => {
  it("runs the Worker first only for /api/* and /oauth/*", () => {
    expect(config.assets?.run_worker_first).toEqual(["/api/*", "/oauth/*"]);
  });

  it("serves the static 404 page for unknown URLs", () => {
    expect(config.assets?.not_found_handling).toBe("404-page");
  });

  it("defines a separate dev Worker", () => {
    const dev = config.env?.["dev"];
    expect(dev).toBeDefined();
    expect(dev?.name).toBeTruthy();
    expect(dev?.name).not.toBe(config.name);
  });

  it("contains no account id", () => {
    expect(raw).not.toMatch(/account_id/i);
  });
});
