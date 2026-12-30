import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Observability = {
  enabled?: boolean;
  logs?: { enabled?: boolean; invocation_logs?: boolean };
};

const raw = readFileSync(new URL("./wrangler.jsonc", import.meta.url), "utf8");
const config = JSON.parse(raw) as {
  name: string;
  observability?: Observability;
  assets?: { run_worker_first?: unknown; not_found_handling?: unknown };
  send_email?: Record<string, unknown>[];
  ratelimits?: unknown[];
  env?: Record<
    string,
    {
      name?: string;
      observability?: Observability;
      send_email?: Record<string, unknown>[];
      ratelimits?: unknown[];
      vars?: Record<string, string>;
    }
  >;
};

describe("wrangler.jsonc", () => {
  it("runs the Worker first only for /api/* (AC1)", () => {
    expect(config.assets?.run_worker_first).toEqual(["/api/*"]);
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

  describe.each([
    ["top level", () => config],
    ["env.dev", () => config.env?.["dev"]],
  ])("%s", (_label, scope) => {
    it("has a send_email binding without a destination address (AC1)", () => {
      const bindings = scope()?.send_email;
      expect(bindings?.length).toBeGreaterThan(0);
      for (const binding of bindings ?? []) {
        expect(binding).not.toHaveProperty("destination_address");
        expect(binding).not.toHaveProperty("allowed_destination_addresses");
      }
    });

    it("has a ratelimits binding (AC4)", () => {
      expect(scope()?.ratelimits?.length).toBeGreaterThan(0);
    });
  });

  it("prefixes dev subjects with [DEV] (AC6)", () => {
    expect(config.env?.["dev"]?.vars?.["SUBJECT_PREFIX"]?.startsWith("[DEV]")).toBe(true);
  });

  it("contains no email address (AC6)", () => {
    expect(raw).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.-]+/);
  });

  it("keeps error logging on and invocation logs off, in production and dev (#161 AC2)", () => {
    expect(config.observability?.logs?.enabled).toBe(true);
    expect(config.observability?.logs?.invocation_logs).toBe(false);
    // Wrangler inherits `observability` into an environment that does not set
    // it; an `env.dev` block of its own must not switch either setting.
    const dev = config.env?.["dev"]?.observability;
    if (dev !== undefined) {
      expect(dev.logs?.enabled).toBe(true);
      expect(dev.logs?.invocation_logs).toBe(false);
    }
  });
});
