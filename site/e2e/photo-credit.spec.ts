import type { Locator, Page } from "@playwright/test";
import { readEntry } from "../tests/content";
import { ui } from "../src/i18n/ui";
import { expect, test } from "./support/test";
import { mobile } from "./support/viewport";

// Photo credits at the picture (issue #176). Credits come from the content
// entries and the label from the UI strings; none is retyped here
// (.claude/rules/testing.md). Each check holds for a photo with and without
// a credit, so it stays true whichever photos the authors credit.
const ENSEMBLE_URL = new URL("../src/content/ensemble/de/ensemble.yaml", import.meta.url);
const REFERENCES_URL = new URL("../src/content/references/de/references.yaml", import.meta.url);

const norm = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim();
const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function creditLabel(): string {
  const t = (ui.de as unknown as { photo?: { creditLabel?: string } }).photo?.creditLabel;
  if (!t?.trim()) throw new Error("ui.de.photo.creditLabel is missing");
  return t.trim();
}

const credit = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? norm(value) : null;

function ensembleCredit(): string | null {
  return credit(readEntry(ENSEMBLE_URL)["credit"]);
}

function referenceCredits(): (string | null)[] {
  const list = readEntry(REFERENCES_URL)["photos"] as Record<string, unknown>[];
  return list.map((p) => credit(p["credit"]));
}

/** The figure's text as rendered, and whether the text holding `value` is visible. */
async function figureText(figure: Locator, value: string | null) {
  return figure.evaluate((fig, value) => {
    const norm = (t: string | null) => (t ?? "").replace(/\s+/g, " ").trim();
    let visible = false;
    if (value) {
      const walker = document.createTreeWalker(fig, NodeFilter.SHOW_TEXT);
      for (let t = walker.nextNode(); t; t = walker.nextNode()) {
        const own = norm(t.textContent);
        if (!own || !(own.includes(value) || value.includes(own))) continue;
        const r = t.parentElement?.getBoundingClientRect();
        const style = t.parentElement ? getComputedStyle(t.parentElement) : null;
        if (r && r.width > 1 && r.height > 1 && style?.visibility !== "hidden") visible = true;
      }
    }
    // Elements that render nothing: no text and no image inside.
    const media = "img, picture, source, video, svg";
    const empty = [...fig.querySelectorAll("*")]
      .filter((e) => !e.matches(media) && !e.querySelector(media) && !e.closest("svg"))
      .filter((e) => !norm(e.textContent))
      .map((e) => e.outerHTML.slice(0, 80));
    return { text: norm(fig.textContent), visible, empty };
  }, value);
}

/** Checks one figure against its own credit and the credits of the other photos. */
async function expectCredit(figure: Locator, own: string | null, others: (string | null)[]) {
  const label = creditLabel();
  const seen = await figureText(figure, own);
  if (own) {
    expect(seen.text, "label followed by the credit").toMatch(
      new RegExp(`${escape(label)}\\s*${escape(own)}`),
    );
    expect(seen.visible, `credit "${own}" is visible`).toBe(true);
  } else {
    expect(seen.text, "no credit label without a credit").not.toContain(label);
    expect(seen.empty, "no empty element in the figure").toEqual([]);
  }
  for (const other of others) {
    if (other && other !== own) expect(seen.text, "another photo's credit").not.toContain(other);
  }
}

const section = (page: Page, id: string): Locator => page.locator(`main section#${id}`);

test.use(mobile);

test(
  "the group photo's figure shows the label and the entry's credit, or no credit at all (AC1, AC3)",
  { tag: "@structure" },
  async ({ page }) => {
    const own = ensembleCredit();
    await page.goto("/");
    const figure = section(page, "ensemble").locator("figure");
    await expect(figure).toHaveCount(1);
    await expect(figure.locator("img")).toHaveCount(1);
    await expectCredit(figure, own, referenceCredits());
  },
);

test(
  "each reference photo's figure shows its own credit with the label and no other photo's credit (AC2, AC3)",
  { tag: "@structure" },
  async ({ page }) => {
    const credits = referenceCredits();
    const others = [...credits, ensembleCredit()];
    await page.goto("/");
    const figures = section(page, "referenzen").locator("figure");
    await expect(figures).toHaveCount(credits.length);
    for (const [i, own] of credits.entries()) {
      await test.step(`photo ${i + 1}`, () => expectCredit(figures.nth(i), own, others));
    }
  },
);

// Untagged, so WebKit runs it too: what a visitor sees at a credited photo.
test("a credited photo shows the label and its credit visibly at the photo (AC1, AC2)", async ({
  page,
}) => {
  const label = creditLabel();
  const credited = [
    { figure: section(page, "ensemble").locator("figure"), own: ensembleCredit() },
    ...referenceCredits().map((own, i) => ({
      figure: section(page, "referenzen").locator("figure").nth(i),
      own,
    })),
  ].filter((photo): photo is { figure: Locator; own: string } => photo.own !== null);
  await page.goto("/");
  for (const { figure, own } of credited) {
    await test.step(own, async () => {
      await figure.scrollIntoViewIfNeeded();
      await expect(figure.locator("img")).toBeVisible();
      await expect(figure).toContainText(new RegExp(`${escape(label)}\\s*${escape(own)}`));
      await expect(figure.getByText(own)).toBeVisible();
    });
  }
});
