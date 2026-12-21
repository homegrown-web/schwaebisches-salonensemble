/**
 * Vitest global setup for the site project: tests that read the built site
 * (design-sync, #146) need site/dist. Build it once when it is missing, as in
 * CI's unit job and on a fresh checkout; an existing build is reused.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

export default function setup(): void {
  const site = join(import.meta.dirname, "..");
  if (existsSync(join(site, "dist", "index.html"))) {
    console.info("site/dist exists and is reused; run `pnpm build` if it predates your changes.");
    return;
  }
  execFileSync("pnpm", ["exec", "astro", "build"], { cwd: site, stdio: "inherit" });
}
