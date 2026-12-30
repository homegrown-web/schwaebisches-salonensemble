import type { Locator, Page } from "@playwright/test";
import { readEntry } from "../tests/content";
import { expectNoAxeViolations } from "./support/axe";
import { tabTo } from "./support/keyboard";
import { expect, test } from "./support/test";
import { mobile, desktop } from "./support/viewport";

// Occasion and programme cards that collapse on phones (issue #184).
// Texts come from the content entries; none is retyped here.
type Rec = Record<string, unknown>;
const s = (v: unknown) => String(v).replace(/\s+/g, " ").trim();
const read = (path: string) => readEntry(new URL(`../src/content/${path}`, import.meta.url));

interface Card {
  title: string;
  /** Texts below the heading: hidden while the card is closed. */
  content: string[];
}

interface Group {
  name: string;
  section: string;
  level: number;
  cards: () => Card[];
}

const occasions: Group = {
  name: "occasions",
  section: "main section#anlaesse",
  level: 3,
  cards: () =>
    (read("occasions/de/occasions.yaml")["occasions"] as Rec[]).map((o) => ({
      title: s(o["title"]),
      content: [o["description"], o["lineUp"], o["duration"], o["action"]].map(s),
    })),
};

const programmes: Group = {
  name: "programmes",
  section: "main section#hoeren",
  level: 4,
  cards: () =>
    ((read("listen/de/listen.yaml")["programmes"] as Rec)["items"] as Rec[]).map((p) => ({
      title: s(p["title"]),
      content: [
        p["description"],
        ...(p["works"] as Rec[]).flatMap((w) => [w["title"], w["composer"]]),
        p["closing"],
      ].map(s),
    })),
};

const groups = [occasions, programmes];

function anyOccasion(): Card {
  const a = read("occasions/de/occasions.yaml")["anyOccasion"] as Rec;
  return { title: s(a["title"]), content: [a["description"], a["action"]].map(s) };
}

function mix() {
  const m = (read("listen/de/listen.yaml")["programmes"] as Rec)["mix"] as Rec | undefined;
  if (!m) throw new Error("the listen entry has no programmes.mix");
  const rows = (m["parts"] as Rec[]).flatMap((p) => [s(p["part"]), s(p["style"])]);
  return {
    title: s(m["title"]),
    action: s(m["action"]),
    content: [s(m["description"]), ...rows, s(m["action"])],
  };
}

const heading = (page: Page, group: Group, title: string): Locator =>
  page
    .locator(group.section)
    .getByRole("heading", { level: group.level, name: title, exact: true });

const toggle = (page: Page, group: Group, card: Card): Locator =>
  heading(page, group, card.title).getByRole("button", { name: card.title, exact: true });

const cardOf = (page: Page, group: Group, title: string): Locator =>
  page
    .locator(group.section)
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { level: group.level, name: title, exact: true }) });

/** The extra card of the programmes: the closest element around its title that holds a link. */
const mixCard = (page: Page): Locator =>
  page
    .locator(programmes.section)
    .getByRole("heading", { name: mix().title, exact: true })
    .locator("xpath=ancestor::*[.//a][1]");

async function expectContent(card: Locator, content: string[], shown: boolean): Promise<void> {
  await expect(card).toHaveCount(1);
  for (const text of content) {
    await expect(card.getByText(text).first(), text).toBeVisible({ visible: shown });
  }
}

async function expectOpen(page: Page, group: Group, card: Card, open: boolean): Promise<void> {
  await expect(toggle(page, group, card)).toHaveAttribute("aria-expanded", String(open));
  await expectContent(cardOf(page, group, card.title), card.content, open);
}

/** Every card, the two extra ones included, shows its content and has no button. */
async function expectAllComplete(page: Page): Promise<void> {
  for (const group of groups) {
    for (const card of group.cards()) {
      const el = cardOf(page, group, card.title);
      await expectContent(el, card.content, true);
      await expect(el.getByRole("button")).toHaveCount(0);
    }
  }
  await expectExtraCardsComplete(page);
}

async function expectExtraCardsComplete(page: Page): Promise<void> {
  const any = anyOccasion();
  for (const [el, content] of [
    [cardOf(page, occasions, any.title), any.content],
    [mixCard(page), mix().content],
  ] as const) {
    await expectContent(el, content, true);
    await expect(el.getByRole("button")).toHaveCount(0);
  }
}

test.describe("mobile", () => {
  test.use(mobile);

  for (const group of groups) {
    test(`${group.name}: each card is a heading with a show/hide button, the first starts open, several can be open (#184 AC2)`, async ({
      page,
    }) => {
      const cards = group.cards();
      const [first, second] = cards as [Card, Card];
      await page.goto("/");
      for (const [i, card] of cards.entries()) await expectOpen(page, group, card, i === 0);

      await toggle(page, group, second).click();
      await expectOpen(page, group, second, true);
      await expectOpen(page, group, first, true);

      await toggle(page, group, first).click();
      await expectOpen(page, group, first, false);
      await expectOpen(page, group, second, true);
    });

    test(`${group.name}: the show/hide button works from the keyboard (#184 AC2)`, async ({
      page,
    }) => {
      const [first, second] = group.cards() as [Card, Card];
      await page.goto("/");
      await expectOpen(page, group, first, true);
      await toggle(page, group, first).focus();
      await tabTo(page, toggle(page, group, second));
      await page.keyboard.press("Enter");
      await expectOpen(page, group, second, true);
      await page.keyboard.press("Space");
      await expectOpen(page, group, second, false);
    });
  }

  test("the two extra cards are complete and have no show/hide button at 390 px (#184 AC2)", async ({
    page,
  }) => {
    await page.goto("/");
    await expectExtraCardsComplete(page);
  });

  test(
    "with all cards opened the page has no axe violations (#184 AC2)",
    { tag: "@a11y" },
    async ({ page }) => {
      await page.goto("/");
      for (const group of groups) {
        for (const card of group.cards().slice(1)) {
          await toggle(page, group, card).click();
          await expectOpen(page, group, card, true);
        }
      }
      await expectNoAxeViolations(page);
    },
  );

  test("cards collapse up to 700 px and are all complete above (#184 AC2, AC3)", async ({
    page,
  }) => {
    await page.goto("/");
    // The limit the criterion names; the presets do not cover it.
    await page.setViewportSize({ width: 700, height: 844 });
    for (const group of groups) {
      for (const [i, card] of group.cards().entries()) await expectOpen(page, group, card, i === 0);
    }
    await page.setViewportSize({ width: 701, height: 844 });
    await expectAllComplete(page);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("every card is complete and has no show/hide button at 390 px (#184 AC4)", async ({
      page,
    }) => {
      await page.goto("/");
      await expectAllComplete(page);
    });
  });
});

test.describe("desktop", () => {
  test.use(desktop);

  test("all cards are complete and have no show/hide button at 1280 px (#184 AC3)", async ({
    page,
  }) => {
    await page.goto("/");
    await expectAllComplete(page);
  });

  test(
    "after the programmes one more card from the entry shows an example evening and links to the enquiry form (#184 AC5)",
    { tag: "@structure" },
    async ({ page }) => {
      const { title, action, content } = mix();
      await page.goto("/");
      const titles = [...programmes.cards().map((c) => c.title), title];
      const headings = (
        await page.locator(programmes.section).getByRole("heading").allTextContents()
      ).map(s);
      expect(headings.slice(-titles.length)).toEqual(titles);

      // Description, then each part of the evening with its style, then the link.
      const text = s(await mixCard(page).textContent());
      let from = 0;
      for (const part of content) {
        const at = text.indexOf(part, from);
        expect(at, `"${part}" in entry order`).toBeGreaterThanOrEqual(0);
        from = at + part.length;
      }

      const link = mixCard(page).getByRole("link");
      await expect(link).toHaveAccessibleName(action);
      await expect(link).toHaveAttribute("href", "/#anfrage");
    },
  );
});
