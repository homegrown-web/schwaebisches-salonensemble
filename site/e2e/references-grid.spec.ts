import type { Page } from "@playwright/test";
import { readEntry } from "../tests/content";
import { ui } from "../src/i18n/ui";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";

// Photo grid of the references section (issue #226). The number of photos
// and their credits come from the content entry, so the checks hold when the
// authors add or remove photos.
const ENTRY_URL = new URL("../src/content/references/de/references.yaml", import.meta.url);

/** Rounding tolerance for edges, in px. */
const TOLERANCE = 1.5;

type Box = { left: number; right: number; top: number; bottom: number };
type Photo = { index: number; img: Box; caption: Box };

const width = (box: Box) => box.right - box.left;

/** One item per photo in entry order: its credit, or null. */
function entryCredits(): (string | null)[] {
  const list = readEntry(ENTRY_URL)["photos"] as Record<string, unknown>[];
  return list.map(({ credit }) =>
    typeof credit === "string" && credit.trim() ? credit.trim() : null,
  );
}

const figures = (page: Page) => page.locator("main section#referenzen figure");

/** The photos in entry order, grouped into the rows they are shown in, and the table's box. */
async function layout(page: Page): Promise<{ rows: Photo[][]; table: Box }> {
  await expect(figures(page)).toHaveCount(entryCredits().length);
  const table = page.locator("main section#referenzen ul").filter({ has: page.locator("dl") });
  await expect(table).toHaveCount(1);

  // Measured in one call, so all boxes share the same scroll position.
  const measured = await table.evaluate((ul) => {
    const box = (e: Element) => {
      const { left, right, top, bottom } = e.getBoundingClientRect();
      return { left, right, top, bottom };
    };
    const figures = [...ul.closest("section")!.querySelectorAll("figure")];
    return {
      table: box(ul),
      photos: figures.map((figure, index) => ({
        index,
        img: box(figure.querySelector("img")!),
        caption: box(figure.querySelector("figcaption")!),
      })),
    };
  });

  // A photo continues the row if it stands to the right of the previous one
  // and beside it; otherwise it starts a new row.
  const rows: Photo[][] = [];
  for (const photo of measured.photos) {
    const previous = rows.at(-1)?.at(-1);
    const beside =
      previous !== undefined &&
      photo.img.left >= previous.img.right &&
      photo.img.top < previous.img.bottom &&
      photo.img.bottom > previous.img.top;
    if (beside) rows.at(-1)!.push(photo);
    else rows.push([photo]);
  }
  return { rows, table: measured.table };
}

const indexes = (rows: Photo[][]) => rows.map((row) => row.map((photo) => photo.index));

/** Every row starts and ends at the table's edges and leaves only gaps between its photos. */
function expectFullRows(rows: Photo[][], table: Box) {
  rows.forEach((row, i) => {
    const name = `row ${i + 1}`;
    const start = row[0]!.img.left - table.left;
    const end = row.at(-1)!.img.right - table.right;
    expect(Math.abs(start), `${name} starts at the table's left edge`).toBeLessThanOrEqual(
      TOLERANCE,
    );
    expect(Math.abs(end), `${name} ends at the table's right edge`).toBeLessThanOrEqual(TOLERANCE);
    const filled = row.reduce((sum, photo) => sum + width(photo.img), 0);
    expect(filled / width(table), `${name} is filled by its photos`).toBeGreaterThan(0.9);
    if (i > 0) {
      const above = Math.max(...rows[i - 1]!.map((photo) => photo.img.bottom));
      const top = Math.min(...row.map((photo) => photo.img.top));
      expect(top, `${name} is below the row before it`).toBeGreaterThanOrEqual(above);
    }
  });
}

test.describe("desktop", () => {
  test.use(desktop);

  test("photo rows start and end at the reference table's edges at any window height (AC1)", async ({
    page,
  }) => {
    await page.goto("/");
    await test.step("preset height", async () => {
      const { rows, table } = await layout(page);
      expectFullRows(rows, table);
    });
    await test.step("low window", async () => {
      // The criterion holds for any height; the preset covers only one.
      await page.setViewportSize({ width: desktop.viewport.width, height: 600 });
      const { rows, table } = await layout(page);
      expectFullRows(rows, table);
    });
  });

  test("five photos: two share the first row, three smaller ones the second, in entry order (AC2)", async ({
    page,
  }) => {
    test.skip(entryCredits().length !== 5, "The criterion is about five photos");
    await page.goto("/");
    const { rows } = await layout(page);
    expect(indexes(rows)).toEqual([
      [0, 1],
      [2, 3, 4],
    ]);
    const smallestAbove = Math.min(...rows[0]!.map((photo) => width(photo.img)));
    for (const photo of rows[1]!) {
      expect(width(photo.img), `photo ${photo.index + 1}`).toBeLessThan(smallestAbove);
    }
  });

  test("photos sit two per row on a tablet, an odd first one alone, at the table's edges (AC3)", async ({
    page,
  }) => {
    // 820 px is the criterion's tablet width; no preset covers it.
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.goto("/");
    const { rows, table } = await layout(page);

    const all = entryCredits().map((_, i) => i);
    const expected: number[][] = all.length % 2 === 1 ? [[0]] : [];
    for (let i = all.length % 2; i < all.length; i += 2) expected.push([i, i + 1]);
    expect(indexes(rows)).toEqual(expected);
    expectFullRows(rows, table);
  });

  test("captions in a row start at the same height, a credit follows its caption (AC5)", async ({
    page,
  }) => {
    await page.goto("/");
    const { rows } = await layout(page);
    const shared = rows.filter((row) => row.length > 1);
    if (entryCredits().length > 1) {
      expect(shared.length, "rows with more than one photo").toBeGreaterThan(0);
    }
    for (const row of shared) {
      for (const photo of row) {
        expect(
          Math.abs(photo.caption.top - row[0]!.caption.top),
          `captions of photos ${row[0]!.index + 1} and ${photo.index + 1} start at one height`,
        ).toBeLessThanOrEqual(TOLERANCE);
      }
    }

    for (const [i, credit] of entryCredits().entries()) {
      if (!credit) continue;
      const figure = figures(page).nth(i);
      await expect(figure.getByText(credit)).toBeVisible();
      // Reading order: caption, then label and credit.
      const text = ((await figure.textContent()) ?? "").replace(/\s+/g, " ");
      const caption = ((await figure.locator("figcaption").textContent()) ?? "")
        .replace(/\s+/g, " ")
        .trim();
      expect(
        text.indexOf(ui.de.photo.creditLabel, text.indexOf(caption) + caption.length),
        `the credit of photo ${i + 1} comes after its caption`,
      ).toBeGreaterThan(-1);
      // And on screen: not above the caption, e.g. between photo and caption.
      const creditBox = (await figure.getByText(credit).boundingBox())!;
      const captionBox = (await figure.locator("figcaption").boundingBox())!;
      expect(creditBox.y, `credit of photo ${i + 1} is not above its caption`).toBeGreaterThan(
        captionBox.y - TOLERANCE,
      );
    }
  });
});

test.describe("mobile", () => {
  test.use(mobile);

  test("photos are stacked in one column, each as wide as the table (AC4)", async ({ page }) => {
    await page.goto("/");
    const { rows, table } = await layout(page);
    expect(indexes(rows)).toEqual(entryCredits().map((_, i) => [i]));
    expectFullRows(rows, table);
  });
});
