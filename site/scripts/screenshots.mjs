// Captures every built page at phone and desktop width as JPEG, so changes can
// be reviewed from a phone (CI uploads them as the artifact "screenshots").
// Run from site/ after `pnpm build`: `node scripts/screenshots.mjs`.
// Output: site/screenshots/<page>-<size>.jpg
import { spawn } from "node:child_process";
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";

const PORT = 4322;
const HOST = "127.0.0.1";
const BASE = `http://${HOST}:${PORT}`;
const DIST = "dist";
const OUT = "screenshots";
const SIZES = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 800 },
];

/** Every built page as a URL path, e.g. "/", "/impressum/" or "/404.html". */
async function pages(dir, prefix = "/") {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && !entry.name.startsWith("_")) {
      found.push(...(await pages(path.join(dir, entry.name), `${prefix}${entry.name}/`)));
    } else if (entry.name === "index.html") {
      found.push(prefix);
    } else if (entry.name.endsWith(".html")) {
      found.push(`${prefix}${entry.name}`);
    }
  }
  return found;
}

async function waitForServer() {
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      await fetch(BASE);
      return;
    } catch {
      // preview server not up yet
    }
    await sleep(500);
  }
  throw new Error(`Preview server did not start on ${BASE}`);
}

// Same flags as the Playwright webServer (playwright.config.ts), but bound to IPv4 explicitly:
// "localhost" may resolve to ::1 while the server listens on 127.0.0.1. Output shown for debugging.
const server = spawn("pnpm", ["preview", "--host", HOST, "--port", String(PORT), "--ignore-lock"], {
  stdio: ["ignore", "inherit", "inherit"],
});
try {
  await waitForServer();
  await mkdir(OUT, { recursive: true });
  const executablePath = process.env["PW_CHROMIUM_PATH"];
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  for (const size of SIZES) {
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height } });
    for (const url of await pages(DIST)) {
      await page.goto(BASE + url, { waitUntil: "networkidle" });
      // A full-page capture does not scroll, so lazy images below the fold
      // would stay blank: load them all and wait until each one is decoded.
      const broken = await page.evaluate(async () => {
        const results = await Promise.all(
          Array.from(document.images, (img) => {
            img.loading = "eager";
            return img.decode().then(
              () => null,
              () => img.currentSrc || img.src,
            );
          }),
        );
        return results.filter(Boolean);
      });
      if (broken.length > 0) console.warn(`Images failed to load on ${url}: ${broken.join(", ")}`);
      const slug =
        url === "/"
          ? "home"
          : url
              .replace(/\.html$/, "")
              .replaceAll("/", "-")
              .replace(/^-|-$/g, "");
      await page.screenshot({
        path: path.join(OUT, `${slug}-${size.name}.jpg`),
        fullPage: true,
        type: "jpeg",
        quality: 70,
      });
    }
    await page.close();
  }
  await browser.close();
} finally {
  server.kill();
}
