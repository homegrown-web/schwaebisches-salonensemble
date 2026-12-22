import { type Page } from "@playwright/test";
import { ui } from "../src/i18n/ui";
import { readEntry } from "../tests/content";
import { dist, htmlFiles, toPath } from "./support/built-pages";
import { fillValidEnquiry, waitForFocusedConfirmation } from "./support/enquiry-form";
import { headersOfEveryPath } from "./support/security";
import { expect, test } from "./support/test";
import { mobile } from "./support/viewport";

// The pages under the CSP of the built `_headers` file (issue #201, AC2).
// `astro preview` ignores that file, so the policy is added to the document
// here. At `mobile`, where the cards collapse.
test.use(mobile);

const ENDPOINT = "**/api/enquiry";
const YOUTUBE = /^https:\/\/([^/]+\.)?(youtube|youtube-nocookie|ytimg|google)\.com\//;

type Recorder = { cspViolations?: string[] };

/** Serves every page with the built CSP and records what it blocks. */
async function enforceCsp(page: Page, change = (html: string) => html): Promise<void> {
  const csp = headersOfEveryPath()["content-security-policy"];
  if (!csp) throw new Error("_headers sets no Content-Security-Policy");
  await page.addInitScript(() => {
    const violations: string[] = [];
    (window as Recorder).cspViolations = violations;
    document.addEventListener("securitypolicyviolation", (e) => {
      violations.push(`${e.effectiveDirective} blocked ${e.blockedURI}`);
    });
  });
  await page.route(
    (url) => url.hostname === "localhost",
    async (route) => {
      if (route.request().resourceType() !== "document") return route.fallback();
      const response = await route.fetch();
      return route.fulfill({
        response,
        headers: { ...response.headers(), "content-security-policy": csp },
        body: change(await response.text()),
      });
    },
  );
}

const violations = (page: Page) => page.evaluate(() => (window as Recorder).cspViolations);

test("every built page loads without anything being blocked (#201 AC2)", async ({ page }) => {
  await enforceCsp(page);
  const paths = htmlFiles(dist).map(toPath);
  expect(paths.length).toBeGreaterThan(0);
  for (const path of paths) {
    await page.goto(path);
    expect(await violations(page), path).toEqual([]);
  }
});

test("the collapsible cards open (#201 AC2)", async ({ page }) => {
  await enforceCsp(page);
  await page.goto("/");
  const closed = page.locator('main section#anlaesse button[aria-expanded="false"]');
  const before = await closed.count();
  expect(before).toBeGreaterThan(0);
  await closed.first().click();
  await expect(closed).toHaveCount(before - 1);
  expect(await violations(page)).toEqual([]);
});

test("the enquiry form sends and shows its confirmation (#201 AC2)", async ({ page }) => {
  await enforceCsp(page);
  await page.route(ENDPOINT, (route) => route.fulfill({ status: 200, json: { ok: true } }));
  await page.goto("/");
  await fillValidEnquiry(page);
  await page.locator('main section#anfrage form button[type="submit"]').click();
  await waitForFocusedConfirmation(page);
  expect(await violations(page)).toEqual([]);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the enquiry form posts to the endpoint (#201 AC2)", async ({ page }) => {
    await enforceCsp(page);
    await page.route(ENDPOINT, (route) =>
      route.fulfill({ contentType: "text/html", body: "<h1>posted</h1>" }),
    );
    await page.goto("/");
    await fillValidEnquiry(page);
    await page.locator('main section#anfrage form button[type="submit"]').click();
    await expect(page.getByRole("heading", { name: "posted" })).toBeVisible();
  });
});

test("a recording is loaded when played (#201 AC2)", async ({ page }) => {
  await enforceCsp(page);
  // Until the recordings are delivered the players have no file: use one at
  // the place the build puts them. The request is the proof, not the sound.
  const file = "/_astro/recording.mp3";
  await page.route(`**${file}`, (route) => route.fulfill({ contentType: "audio/mpeg", body: "" }));
  await page.goto("/");
  const audio = page.locator("main section#hoeren audio").first();
  // The recording's own files, or the stand-in. Known by URL, because
  // Playwright reports no resource type "media" in WebKit.
  const urls = await audio.evaluate((el: HTMLAudioElement, fallback) => {
    const own = [el, ...el.querySelectorAll("source")].map(({ src }) => src).filter(Boolean);
    return own.length > 0 ? own : [new URL(fallback, document.baseURI).href];
  }, file);
  const requested = page.waitForRequest((r) => urls.includes(r.url()), { timeout: 5000 });
  await audio.evaluate((el: HTMLAudioElement, [url]) => {
    if (!el.src && !el.querySelector("source[src]")) el.src = url ?? "";
    el.play().catch(() => undefined);
  }, urls);
  await requested;
  expect(await violations(page)).toEqual([]);
});

test("the reference photos load and keep their focal point (#201 AC2)", async ({ page }) => {
  const entry = readEntry(new URL("../src/content/references/de/references.yaml", import.meta.url))[
    "photos"
  ] as { focus?: string }[];
  await enforceCsp(page);
  await page.goto("/");
  const images = page.locator("main section#referenzen figure img");
  await expect(images).toHaveCount(entry.length);
  for (const [i, photo] of entry.entries()) {
    const image = images.nth(i);
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    if (photo.focus) await expect(image).toHaveCSS("object-position", photo.focus.trim());
  }
  expect(await violations(page)).toEqual([]);
});

test("the click-to-load YouTube player loads (#201 AC2)", async ({ page }) => {
  await enforceCsp(page);
  await page.route(YOUTUBE, (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>player</h1>" }),
  );
  await page.goto("/");
  const section = page.locator("main section#hoeren");
  await section.getByRole("button", { name: ui.de.listen.loadVideo, exact: true }).click();
  await expect(
    section.frameLocator("iframe").getByRole("heading", { name: "player" }),
  ).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("an inline script that is not part of the build is blocked (#201 AC2)", async ({ page }) => {
  await enforceCsp(page, (html) =>
    html.replace("</body>", '<script>document.title = "foreign";</script></body>'),
  );
  await page.goto("/");
  await expect
    .poll(() => violations(page))
    .toEqual([expect.stringMatching(/^script-src(-elem)? blocked inline$/)]);
  await expect(page).not.toHaveTitle("foreign");
});
