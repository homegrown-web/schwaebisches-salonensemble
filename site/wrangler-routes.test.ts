import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const MAIN_DOMAIN = "schwaebisches-salonensemble.com";

type Route = { pattern?: string; custom_domain?: boolean; zone_name?: string };
type Scope = { routes?: Route[]; workers_dev?: boolean; preview_urls?: boolean };

const raw = readFileSync(new URL("./wrangler.jsonc", import.meta.url), "utf8");
const config = JSON.parse(raw) as Scope & { env?: Record<string, Scope> };
const dev = config.env?.["dev"];

const customDomains = (scope: Scope | undefined) =>
  (scope?.routes ?? []).filter((route) => route.custom_domain === true);

describe("wrangler.jsonc routes", () => {
  it("serves production on exactly the main domain as a custom domain (AC1)", () => {
    expect(customDomains(config)).toEqual([{ pattern: MAIN_DOMAIN, custom_domain: true }]);
  });

  it("gives env.dev its own custom domain on a subdomain of the main domain (AC2)", () => {
    expect(dev).toHaveProperty("routes");
    const routes = customDomains(dev);
    expect(routes).toHaveLength(1);
    expect(routes[0]?.pattern).toMatch(/^[a-z0-9-]+\./);
    expect(routes[0]?.pattern?.endsWith(`.${MAIN_DOMAIN}`)).toBe(true);
    expect(routes[0]).not.toHaveProperty("zone_name");
  });

  it("never lets one environment claim the other's host (AC3)", () => {
    const hosts = (scope: Scope | undefined) => (scope?.routes ?? []).map((route) => route.pattern);
    const prodHosts = hosts(config);
    const devHosts = hosts(dev);
    expect(prodHosts.length).toBeGreaterThan(0);
    expect(devHosts.length).toBeGreaterThan(0);
    for (const host of devHosts) expect(prodHosts).not.toContain(host);
  });

  it("keeps workers.dev and preview URLs off in production and workers.dev on in dev (AC4)", () => {
    expect(config.workers_dev).toBe(false);
    expect(config.preview_urls).toBe(false);
    expect(dev?.workers_dev).toBe(true);
  });
});
