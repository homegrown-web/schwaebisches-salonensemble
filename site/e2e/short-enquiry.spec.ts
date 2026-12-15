import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page, type Request } from "@playwright/test";
import { ENQUIRY_LIMITS } from "../src/enquiry/schema";
import { HONEYPOT_FIELD, STARTED_FIELD } from "../src/enquiry/handler";
import { siteConfig } from "../src/site.config";
import { ui } from "../src/i18n/ui";
import { readEntry, text } from "../tests/content";
import { lowContrastText } from "./support/contrast";

// Texts, slugs and labels come from the content entries and the UI strings;
// none is retyped here (.claude/rules/testing.md).
const ENTRY_URL = new URL("../src/content/shortEnquiry/de/shortEnquiry.yaml", import.meta.url);
const OCCASIONS_URL = new URL("../src/content/occasions/de/occasions.yaml", import.meta.url);
const norm = (v: string) => v.replace(/\s+/g, " ").trim();

function entry() {
  const e = readEntry(ENTRY_URL);
  return {
    heading: text(e, "heading"),
    intro: text(e, "intro"),
    submit: text(e, "submit"),
    note: text(e, "note"),
  };
}

function occasions() {
  const list = readEntry(OCCASIONS_URL)["occasions"] as Record<string, unknown>[];
  return list.map((o) => ({ slug: String(o["slug"]).trim(), kind: String(o["kind"]).trim() }));
}

/** The visible label text of a field, from `ui.de.shortEnquiry` (keyed by field name). */
function labelOf(name: string): string {
  const strings = (ui.de as unknown as { shortEnquiry?: Record<string, unknown> }).shortEnquiry;
  if (!strings) throw new Error("ui.de has no shortEnquiry strings");
  const labels = strings["labels"] as Record<string, unknown> | undefined;
  const value = strings[name] ?? labels?.[name];
  if (typeof value !== "string") throw new Error(`ui.de.shortEnquiry has no label for ${name}`);
  return value;
}

const FIELDS = ["occasion", "date", "place", "email"] as const;
const TEXT_FIELDS = ["date", "place", "email"] as const;

const section = (page: Page): Locator => page.locator("main section#kurzanfrage");
const formOf = (page: Page): Locator => section(page).locator("form");
const field = (page: Page, name: string): Locator => formOf(page).locator(`[name="${name}"]`);
const submit = (page: Page): Locator => formOf(page).locator('button[type="submit"]');
const fullForm = (page: Page): Locator => page.locator("main section#anfrage form");

/** Opens the home page and fails fast unless the short form is there. */
async function open(page: Page): Promise<void> {
  await page.goto("/");
  await expect(formOf(page)).toHaveCount(1);
}

function valid() {
  return {
    occasion: occasions()[0]!.slug,
    date: "Herbst 2026",
    place: "Stuttgart",
    email: "test@example.org",
  };
}

async function fillValid(page: Page): Promise<ReturnType<typeof valid>> {
  const v = valid();
  await field(page, "occasion").selectOption(v.occasion);
  for (const name of TEXT_FIELDS) await field(page, name).fill(v[name]);
  return v;
}

/** The form fields of a request body, whatever the encoding. */
function bodyFields(request: Request): Record<string, string> {
  const body = request.postData() ?? "";
  const type = request.headers()["content-type"] ?? "";
  if (type.includes("json")) return JSON.parse(body) as Record<string, string>;
  if (type.includes("urlencoded")) return Object.fromEntries(new URLSearchParams(body));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/name="([^"]+)"\r?\n\r?\n([\s\S]*?)\r?\n--/g)) {
    out[m[1]!] = m[2]!;
  }
  return out;
}

/**
 * Every visible in-page link whose target is a control (or a group of
 * controls) inside a form: the error summaries' links. For each, the id of
 * the section that holds the target and the target's field name.
 */
async function fieldLinks(page: Page): Promise<{ section: string | null; name: string | null }[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('a[href^="#"]'))
      .filter((a) => a.checkVisibility())
      .flatMap((a) => {
        const target = document.getElementById(a.getAttribute("href")!.slice(1));
        if (!target || !target.closest("form")) return [];
        return [
          {
            section: target.closest("section[id]")?.id ?? null,
            name:
              target.getAttribute("name") ??
              target.querySelector("[name]")?.getAttribute("name") ??
              null,
          },
        ];
      }),
  );
}

/** Waits until focus has left the submit button and marks the focused summary. */
async function focusedSummary(page: Page, sectionId: string): Promise<Locator> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const a = document.activeElement;
        return !!a && a !== document.body && !a.matches('button[type="submit"]');
      }),
    )
    .toBe(true);
  const found = await page.evaluate((id) => {
    const form = document.querySelector(`#${id} form`);
    let summary: Element | null = document.activeElement;
    while (summary && !summary.querySelector('a[href^="#"]')) summary = summary.parentElement;
    if (!form || !summary || summary.contains(form) || form.contains(summary)) return false;
    summary.setAttribute("data-e2e-summary", "");
    return true;
  }, sectionId);
  expect(found, "focused error summary outside the form").toBe(true);
  return page.locator("[data-e2e-summary]");
}

/** Whether the field is invalid and tied to a visible message. */
async function isFlagged(page: Page, name: string): Promise<boolean> {
  return field(page, name).evaluate((c) => {
    if (c.getAttribute("aria-invalid") !== "true") return false;
    const ids = (c.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
    return ids.some((id) => {
      const msg = document.getElementById(id);
      return !!msg && msg.checkVisibility() && (msg.textContent ?? "").trim().length > 0;
    });
  });
}

test("section #kurzanfrage is in main, named by its h2 from the entry, after the quotes and before the listening section (AC1)", async ({
  page,
}) => {
  await open(page);
  const el = section(page);
  await expect(el).toHaveCount(1);
  expect(await el.evaluate((e) => e.tagName.toLowerCase())).toBe("section");

  const h2 = el.getByRole("heading", { level: 2 });
  await expect(h2).toHaveCount(1);
  expect(norm(await h2.innerText())).toBe(norm(entry().heading));
  await expect(el).toHaveAccessibleName(norm(await h2.innerText()));

  const order = await page.evaluate(() => {
    const me = document.querySelector("main #kurzanfrage")!;
    const rel = (sel: string) => {
      const other = document.querySelector(`main ${sel}`);
      if (!other) return "absent";
      return me.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_PRECEDING
        ? "before"
        : "after";
    };
    return { quotes: rel("#stimmen"), listen: rel("#hoeren") };
  });
  expect(["before", "absent"]).toContain(order.quotes);
  expect(["after", "absent"]).toContain(order.listen);
});

test("the section shows the entry's heading, intro, submit label and note (AC1, AC2)", async ({
  page,
}) => {
  await open(page);
  await expect(section(page)).toHaveCount(1);
  const { intro, submit: label, note } = entry();
  const shown = norm(await section(page).innerText());
  expect(shown).toContain(norm(intro));
  expect(shown).toContain(norm(note));
  await expect(submit(page)).toHaveCount(1);
  expect(norm((await submit(page).textContent()) ?? "")).toBe(norm(label));
});

test.describe("form and fields (AC2)", () => {
  test("the form posts to /api/enquiry and marks itself as the short form (AC2)", async ({
    page,
  }) => {
    await open(page);
    const form = formOf(page);
    await expect(form).toHaveCount(1);
    await expect(form).toHaveAttribute("method", /^post$/i);
    await expect(form).toHaveAttribute("action", "/api/enquiry");
    await expect(form.locator('input[type="hidden"][name="kind"]')).toHaveValue("short");
    await expect(form.locator('input[type="hidden"][name="locale"]')).toHaveValue(
      siteConfig.defaultLocale,
    );
    await expect(field(page, STARTED_FIELD)).toHaveCount(1);
  });

  test("the honeypot is present, empty and cannot be focused (AC2)", async ({ page }) => {
    await open(page);
    const honeypot = field(page, HONEYPOT_FIELD);
    await expect(honeypot).toHaveCount(1);
    await expect(honeypot).toHaveValue("");
    const reachable = await honeypot.evaluate((el) => {
      const input = el as HTMLInputElement;
      return input.tabIndex >= 0 && input.checkVisibility();
    });
    expect(reachable).toBe(false);
  });

  test("occasion, date, place and email are required and have a visible label from the UI strings (AC2)", async ({
    page,
  }) => {
    await open(page);
    for (const name of FIELDS) {
      const el = field(page, name);
      await expect(el, name).toHaveCount(1);
      expect(await el.evaluate((e) => (e as HTMLInputElement).required), name).toBe(true);
      const labels = await el.evaluate((e) =>
        Array.from((e as HTMLInputElement).labels ?? [])
          .filter((l) => l.checkVisibility())
          .map((l) => l.textContent ?? ""),
      );
      expect(norm(labels.join(" ")), `label of ${name}`).toContain(norm(labelOf(name)));
    }
  });

  test("occasion is a select whose options are the occasion slugs, labelled with their kind (AC2)", async ({
    page,
  }) => {
    await open(page);
    const select = field(page, "occasion");
    expect(await select.evaluate((e) => e.tagName.toLowerCase())).toBe("select");
    const options = await select
      .locator("option")
      .evaluateAll((nodes) =>
        nodes
          .map((n) => ({ value: (n as HTMLOptionElement).value, label: n.textContent ?? "" }))
          .filter((o) => o.value !== ""),
      );
    const expected = occasions();
    expect(options.map((o) => o.value).sort()).toEqual(expected.map((o) => o.slug).sort());
    for (const { slug, kind } of expected) {
      expect(norm(options.find((o) => o.value === slug)!.label), slug).toBe(norm(kind));
    }
  });

  test("date and place are text inputs, email is type email with autocomplete email, and maxlength follows the shared limits (AC2)", async ({
    page,
  }) => {
    await open(page);
    for (const name of ["date", "place"]) {
      expect(await field(page, name).evaluate((e) => (e as HTMLInputElement).type), name).toBe(
        "text",
      );
    }
    await expect(field(page, "email")).toHaveAttribute("type", "email");
    expect((await field(page, "email").getAttribute("autocomplete"))?.split(/\s+/)).toContain(
      "email",
    );
    for (const name of TEXT_FIELDS) {
      await expect(field(page, name), name).toHaveAttribute(
        "maxlength",
        String(ENQUIRY_LIMITS[name]),
      );
    }
  });
});

test.describe("without JavaScript (AC3)", () => {
  test.use({ javaScriptEnabled: false });

  test("submitting sends one form-encoded top-level POST with kind=short and the field values (AC3)", async ({
    page,
  }) => {
    const posts: { navigation: boolean; contentType: string; body: string }[] = [];
    await page.route("**/api/enquiry", (route) => {
      const request = route.request();
      posts.push({
        navigation: request.isNavigationRequest(),
        contentType: request.headers()["content-type"] ?? "",
        body: request.postData() ?? "",
      });
      return route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<!doctype html><title>ok</title><p>ok</p>",
      });
    });
    await open(page);
    const values = await fillValid(page);
    await submit(page).click();
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0]!.navigation).toBe(true);
    expect(posts[0]!.contentType).toContain("application/x-www-form-urlencoded");
    const params = new URLSearchParams(posts[0]!.body);
    expect(params.get("kind")).toBe("short");
    expect(params.get("locale")).toBe(siteConfig.defaultLocale);
    for (const name of FIELDS) expect(params.get(name), name).toBe(values[name]);
  });
});

test.describe("with JavaScript (AC3)", () => {
  test("an empty submit shows a focused summary with one link per invalid field (AC3)", async ({
    page,
  }) => {
    await open(page);
    await submit(page).click();
    const summary = await focusedSummary(page, "kurzanfrage");
    await expect(summary.locator('a[href^="#"]')).toHaveCount(FIELDS.length);
    const names = (await fieldLinks(page)).map((l) => l.name);
    expect([...names].sort()).toEqual([...FIELDS].sort());
  });

  test("each summary link moves focus to its field (AC3)", async ({ page }) => {
    await open(page);
    await submit(page).click();
    const summary = await focusedSummary(page, "kurzanfrage");
    const links = summary.locator('a[href^="#"]');
    await expect(links).toHaveCount(FIELDS.length);
    for (let i = 0; i < FIELDS.length; i++) {
      const href = (await links.nth(i).getAttribute("href"))!;
      await links.nth(i).click();
      await expect
        .poll(() =>
          page.evaluate((id) => {
            const target = document.getElementById(id);
            const active = document.activeElement;
            return !!target && !!active && (target === active || target.contains(active));
          }, href.slice(1)),
        )
        .toBe(true);
    }
  });

  test("each invalid field has aria-invalid and a message tied by aria-describedby (AC3)", async ({
    page,
  }) => {
    await open(page);
    await submit(page).click();
    await focusedSummary(page, "kurzanfrage");
    for (const name of FIELDS) expect(await isFlagged(page, name), name).toBe(true);
  });

  test("fields the server calls invalid are marked after valid client input (AC3)", async ({
    page,
  }) => {
    await page.route("**/api/enquiry", (route) =>
      route.fulfill({ status: 400, json: { ok: false, invalid: ["email", "place"] } }),
    );
    await open(page);
    await fillValid(page);
    await submit(page).click();
    const summary = await focusedSummary(page, "kurzanfrage");
    await expect(summary.locator('a[href^="#"]')).toHaveCount(2);
    expect(await isFlagged(page, "email")).toBe(true);
    expect(await isFlagged(page, "place")).toBe(true);
    for (const name of ["occasion", "date"]) expect(await isFlagged(page, name), name).toBe(false);
  });

  test("a success posts kind=short with the values and replaces the form with a focused confirmation (AC3)", async ({
    page,
  }) => {
    const requests: Request[] = [];
    await page.route("**/api/enquiry", (route) => {
      requests.push(route.request());
      return route.fulfill({ status: 200, json: { ok: true } });
    });
    await open(page);
    const v = await fillValid(page);
    await submit(page).click();

    await expect(formOf(page)).toHaveCount(0);
    await expect(fullForm(page)).toHaveCount(1);
    expect(requests).toHaveLength(1);
    const sent = bodyFields(requests[0]!);
    expect(sent["kind"]).toBe("short");
    expect(sent["locale"]).toBe(siteConfig.defaultLocale);
    expect(sent[STARTED_FIELD]).toMatch(/^\d+$/);
    for (const name of FIELDS) expect(sent[name], name).toBe(v[name]);

    await expect
      .poll(() =>
        page.evaluate(() => {
          const a = document.activeElement;
          return !!a && !!a.closest("#kurzanfrage") && (a.textContent ?? "").trim().length > 0;
        }),
      )
      .toBe(true);
  });

  test("a failed send shows the failure message in the section (AC3)", async ({ page }) => {
    await page.route("**/api/enquiry", (route) =>
      route.fulfill({ status: 500, json: { ok: false } }),
    );
    await open(page);
    await fillValid(page);
    await submit(page).click();
    await expect(section(page).getByText(norm(ui.de.enquiry.sendFailed))).toBeVisible();
  });
});

test.describe("two forms on one page (AC4)", () => {
  test("no id occurs twice in the document (AC4)", async ({ page }) => {
    await open(page);
    await expect(formOf(page)).toHaveCount(1);
    await expect(fullForm(page)).toHaveCount(1);
    const duplicates = await page.evaluate(() => {
      const seen = new Map<string, number>();
      for (const el of document.querySelectorAll("[id]")) {
        seen.set(el.id, (seen.get(el.id) ?? 0) + 1);
      }
      return [...seen].filter(([, n]) => n > 1).map(([id]) => id);
    });
    expect(duplicates).toEqual([]);
  });

  test("submitting the short form empty shows only its own summary, linking into its own section (AC4)", async ({
    page,
  }) => {
    await open(page);
    await submit(page).click();
    await focusedSummary(page, "kurzanfrage");
    const links = await fieldLinks(page);
    expect(links.length).toBeGreaterThan(0);
    for (const l of links) expect(l.section, String(l.name)).toBe("kurzanfrage");
    const fullInvalid = await fullForm(page).locator('[aria-invalid="true"]').count();
    expect(fullInvalid).toBe(0);
  });

  test("submitting the full form empty shows only its own summary, linking into its own section (AC4)", async ({
    page,
  }) => {
    await open(page);
    await fullForm(page).locator('button[type="submit"]').click();
    await focusedSummary(page, "anfrage");
    const links = await fieldLinks(page);
    expect(links.length).toBeGreaterThan(0);
    for (const l of links) expect(l.section, String(l.name)).toBe("anfrage");
    await expect(formOf(page).locator('[aria-invalid="true"]')).toHaveCount(0);
  });
});

for (const width of [390, 1280]) {
  test.describe(`at ${width} px (AC5)`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
    });

    test("the home page has no horizontal scrolling (AC5)", async ({ page }) => {
      await open(page);
      await expect(formOf(page)).toHaveCount(1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test("every control of the short form is at least 44 x 44 px (AC5)", async ({ page }) => {
      await open(page);
      await expect(formOf(page)).toHaveCount(1);
      const sizes = await formOf(page).evaluate(
        (form, honeypot) =>
          Array.from(form.querySelectorAll("input, select, textarea, button"))
            .filter(
              (el) =>
                (el as HTMLInputElement).type !== "hidden" &&
                (el as HTMLInputElement).name !== honeypot &&
                el.checkVisibility(),
            )
            .map((el) => {
              const r = el.getBoundingClientRect();
              return {
                control: `${el.tagName.toLowerCase()}[name=${(el as HTMLInputElement).name}]`,
                width: r.width,
                height: r.height,
              };
            }),
        HONEYPOT_FIELD,
      );
      expect(sizes.length).toBeGreaterThanOrEqual(5);
      for (const c of sizes) {
        expect(c.width, `${c.control} width`).toBeGreaterThanOrEqual(43.5);
        expect(c.height, `${c.control} height`).toBeGreaterThanOrEqual(43.5);
      }
    });

    test("no critical or serious axe findings in the section (AC5)", async ({ page }) => {
      await open(page);
      await expect(section(page)).toHaveCount(1);
      const { violations } = await new AxeBuilder({ page })
        .include("#kurzanfrage")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      const blocking = violations.filter((v) => v.impact === "critical" || v.impact === "serious");
      expect(blocking).toEqual([]);
    });

    test("all text in the section meets 4.5:1 (AC5)", async ({ page }) => {
      await open(page);
      await expect(section(page)).toHaveCount(1);
      expect(await lowContrastText(section(page))).toEqual([]);
    });
  });
}
