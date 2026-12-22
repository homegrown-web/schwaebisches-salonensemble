import type { Locator, Page, Request } from "@playwright/test";
import { expect, test } from "./support/test";
import { desktop, mobile } from "./support/viewport";
import { enquiryOptions } from "../worker/enquiry-options";
import { isPastDate } from "../src/enquiry/date";
import { ENQUIRY_LIMITS } from "../src/enquiry/schema";
import { siteConfig } from "../src/site.config";
import { ui } from "../src/i18n/ui";
import { readEntry } from "../tests/content";
import { borderContrasts } from "./support/borders";
import { lowContrastText } from "./support/contrast";
import { markSummary as markFocusedSummary, otherOccasion } from "./support/enquiry-form";

// Texts, slugs and labels come from the content entries and the UI strings;
// none is retyped here (.claude/rules/testing.md).
const ENQUIRY_URL = new URL("../src/content/enquiry/de/enquiry.yaml", import.meta.url);
const OCCASIONS_URL = new URL("../src/content/occasions/de/occasions.yaml", import.meta.url);
/** The calendar button's date input: operated through the button only (#170 AC7). */
const PICKER_INPUT = 'input[type="date"][aria-hidden="true"]';
const s = (v: unknown) => String(v).trim();
const norm = (v: string) => v.replace(/\s+/g, " ").trim();

function content() {
  const e = readEntry(ENQUIRY_URL);
  return {
    reassurances: (e["reassurances"] as unknown[]).map(s),
    budgetLabels: e["budgetLabels"] as Record<string, string>,
    lineUpLabels: e["lineUpLabels"] as Record<string, string>,
    otherOccasionLabel: s(e["otherOccasionLabel"]),
  };
}

function occasions() {
  const list = readEntry(OCCASIONS_URL)["occasions"] as Record<string, unknown>[];
  return list.map((o) => ({ slug: s(o["slug"]), kind: s(o["kind"]) }));
}

function requiredMarker(): string {
  const strings = (ui.de as unknown as { enquiry?: Record<string, unknown> }).enquiry;
  const hit = Object.entries(strings ?? {}).find(
    ([key, value]) => /required|marker/i.test(key) && typeof value === "string",
  );
  if (!hit) throw new Error("ui.de.enquiry has no marker for required fields");
  return hit[1] as string;
}

const section = (page: Page): Locator => page.locator("main section#anfrage");
const formOf = (page: Page): Locator => section(page).locator("form");
const field = (page: Page, name: string): Locator => formOf(page).locator(`[name="${name}"]`);
const radio = (page: Page, name: string, value: string): Locator =>
  formOf(page).locator(`input[type="radio"][name="${name}"][value="${value}"]`);

const REQUIRED = ["occasion", "date", "place", "name", "contact"];
const TEXT_FIELDS = ["date", "place", "guests", "name", "contact", "message"];

/** Values that pass any reasonable client-side validation. */
function valid() {
  return {
    occasion: occasions()[0]!.slug,
    date: "Herbst 2026",
    place: "Stuttgart",
    guests: "80",
    budget: enquiryOptions.budgets[0],
    lineUp: enquiryOptions.lineUps[0],
    name: "Test Person",
    contact: "test@example.org",
    message: "Eine Nachricht.",
  };
}

async function fillValid(page: Page): Promise<ReturnType<typeof valid>> {
  const v = valid();
  await radio(page, "occasion", v.occasion).check();
  await radio(page, "budget", v.budget).check();
  await radio(page, "lineUp", v.lineUp).check();
  for (const name of TEXT_FIELDS) {
    await field(page, name).fill(v[name as keyof typeof v]);
  }
  return v;
}

const submit = (page: Page): Locator => formOf(page).locator('button[type="submit"]');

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

// Structure (ADR 0009): once, in Chromium, at mobile.
test.describe("mobile", () => {
  test.use(mobile);

  test(
    "section is the last section in main, named by its h2, and holds a form that posts to the endpoint (AC1)",
    { tag: "@structure" },
    async ({ page }) => {
      await page.goto("/");
      const el = section(page);
      await expect(el).toHaveCount(1);
      expect(await el.evaluate((e) => e.tagName.toLowerCase())).toBe("section");
      const h2 = el.getByRole("heading", { level: 2 });
      await expect(h2).toHaveCount(1);
      const name = (await h2.innerText()).trim();
      expect(name.length).toBeGreaterThan(0);
      await expect(el).toHaveAccessibleName(name);

      const last = await page.evaluate(() => {
        const sections = [...document.querySelectorAll("main > section")];
        return sections[sections.length - 1]?.id;
      });
      expect(last).toBe("anfrage");

      const form = formOf(page);
      await expect(form).toHaveCount(1);
      const target = await form.evaluate((f: HTMLFormElement) => ({
        method: f.method.toLowerCase(),
        path: new URL(f.action).pathname,
      }));
      expect(target).toEqual({ method: "post", path: "/api/enquiry" });
    },
  );

  test(
    "the reassurances of the entry are on the page (AC1)",
    { tag: "@structure" },
    async ({ page }) => {
      await page.goto("/");
      await expect(section(page)).toHaveCount(1);
      const text = norm(await section(page).innerText());
      const { reassurances } = content();
      expect(reassurances.length).toBeGreaterThan(0);
      for (const r of reassurances) expect(text).toContain(norm(r));
    },
  );

  test.describe("fields (AC2)", () => {
    const groups = () => {
      const { budgetLabels, lineUpLabels, otherOccasionLabel } = content();
      return [
        {
          name: "occasion",
          options: [
            ...occasions().map((o) => [o.slug, o.kind] as const),
            [otherOccasion(), otherOccasionLabel] as const,
          ],
        },
        {
          name: "budget",
          options: enquiryOptions.budgets.map((v) => [v, s(budgetLabels[v])] as const),
        },
        {
          name: "lineUp",
          options: enquiryOptions.lineUps.map((v) => [v, s(lineUpLabels[v])] as const),
        },
      ];
    };

    test(
      "occasion, budget and line-up are fieldsets of radios with a legend and the entries' labels (AC2, #170 AC1, AC8)",
      { tag: "@structure" },
      async ({ page }) => {
        await page.goto("/");
        for (const { name, options } of groups()) {
          const radios = formOf(page).locator(`input[type="radio"][name="${name}"]`);
          const found = await radios.evaluateAll((nodes) =>
            nodes.map((n) => {
              const input = n as HTMLInputElement;
              const set = input.closest("fieldset");
              return {
                value: input.value,
                labels: Array.from(input.labels ?? []).map((l) => l.textContent ?? ""),
                fieldset: set
                  ? {
                      legend: set.querySelector(":scope > legend")?.textContent ?? "",
                      radios: set.querySelectorAll('input[type="radio"]').length,
                      same: set === nodes[0]?.closest("fieldset"),
                    }
                  : null,
              };
            }),
          );
          expect(found.map((f) => f.value).sort(), name).toEqual(options.map(([v]) => v).sort());
          for (const [value, label] of options) {
            const item = found.find((f) => f.value === value)!;
            expect(item.labels.map(norm).join(" "), `${name}=${value}`).toContain(norm(label));
            expect(item.fieldset, `${name}=${value} fieldset`).not.toBeNull();
            expect(item.fieldset!.same).toBe(true);
            expect(item.fieldset!.radios).toBe(options.length);
            expect(norm(item.fieldset!.legend).length).toBeGreaterThan(0);
          }
        }
      },
    );

    test(
      "required fields carry required and the marker in their label (AC2)",
      { tag: "@structure" },
      async ({ page }) => {
        await page.goto("/");
        const marker = requiredMarker();
        for (const name of REQUIRED) {
          const els = formOf(page).locator(`[name="${name}"]`);
          expect(await els.count(), name).toBeGreaterThan(0);
          expect(
            await els.evaluateAll((n) => n.some((e) => (e as HTMLInputElement).required)),
          ).toBe(true);
          const labelText = await els.first().evaluate((el) => {
            const input = el as HTMLInputElement;
            if (input.type === "radio")
              return input.closest("fieldset")?.querySelector("legend")?.textContent ?? "";
            return Array.from(input.labels ?? [])
              .map((l) => l.textContent ?? "")
              .join(" ");
          });
          expect(labelText, `label of ${name}`).toContain(marker);
        }
      },
    );

    test(
      "contact is one text input, text fields limit their length, name and contact set autocomplete (AC2, #190 AC3)",
      { tag: "@structure" },
      async ({ page }) => {
        await page.goto("/");
        await expect(field(page, "contact")).toHaveAttribute("type", "text");
        for (const [name, max] of Object.entries(ENQUIRY_LIMITS)) {
          await expect(field(page, name), name).toHaveAttribute("maxlength", String(max));
        }
        expect((await field(page, "name").getAttribute("autocomplete"))?.split(/\s+/)).toContain(
          "name",
        );
        expect((await field(page, "contact").getAttribute("autocomplete"))?.split(/\s+/)).toContain(
          "email",
        );
      },
    );

    test(
      "the date example has no marker left and names a date that is not past (#192 AC1)",
      { tag: "@structure" },
      async ({ page }) => {
        await page.goto("/");
        const example = (await field(page, "date").getAttribute("placeholder")) ?? "";
        expect(example).not.toContain("{{");
        const date = /\d{1,2}\.\d{1,2}\.\d{4}/.exec(example)?.[0] ?? "";
        expect(date, `numeric date in "${example}"`).not.toBe("");
        expect(isPastDate(date, "de", Date.now()), `${date} is past`).toBe(false);
      },
    );
  });

  test.describe("without JavaScript (AC3)", () => {
    test.use({ javaScriptEnabled: false });

    test(
      "the form is a plain POST form to the endpoint (AC3)",
      { tag: "@structure" },
      async ({ page }) => {
        await page.goto("/");
        const form = formOf(page);
        await expect(form).toHaveAttribute("method", /^post$/i);
        await expect(form).toHaveAttribute("action", "/api/enquiry");
      },
    );
  });
});

// Rendering (ADR 0009): both engines, at both presets. The AC6 checks
// used a 900 px height; none of their assertions depends on the height.
for (const [preset, width] of [
  [mobile, 390],
  [desktop, 1280],
] as const) {
  test.describe(preset.viewportPreset, () => {
    test.use(preset);

    test.describe("fields (AC2)", () => {
      test("every other visible control has a visible label (AC2)", async ({ page }) => {
        await page.goto("/");
        const controls = formOf(page).locator(
          `input:not([type="radio"]):not([type="hidden"]):not([type="submit"]):not([name="homepage"]):not(${PICKER_INPUT}), textarea, select`,
        );
        const found = await controls.evaluateAll((nodes) =>
          nodes
            .filter((n) => n.checkVisibility())
            .map((n) => {
              const control = n as HTMLInputElement;
              return {
                name: control.name,
                visibleLabel: Array.from(control.labels ?? []).some(
                  (l) => l.checkVisibility() && (l.textContent ?? "").trim().length > 0,
                ),
              };
            }),
        );
        expect(found.map((f) => f.name)).toEqual(expect.arrayContaining(TEXT_FIELDS));
        for (const f of found) expect(f.visibleLabel, f.name).toBe(true);
      });

      test("hidden fields name the form, the locale and a honeypot nobody can focus (AC2)", async ({
        page,
      }) => {
        await page.goto("/");
        await expect(formOf(page).locator('input[type="hidden"][name="kind"]')).toHaveValue("full");
        await expect(formOf(page).locator('input[type="hidden"][name="locale"]')).toHaveValue(
          siteConfig.defaultLocale,
        );
        const honeypot = field(page, "homepage");
        await expect(honeypot).toHaveCount(1);
        await expect(honeypot).toHaveValue("");
        const reachable = await honeypot.evaluate((el) => {
          const input = el as HTMLInputElement;
          return input.tabIndex >= 0 && input.checkVisibility();
        });
        expect(reachable).toBe(false);
      });
    });

    test.describe("without JavaScript (AC3)", () => {
      test.use({ javaScriptEnabled: false });

      test("submitting sends one form-encoded POST as a top-level navigation (AC3)", async ({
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
        await page.goto("/");
        const values = await fillValid(page);
        await submit(page).click();
        await expect.poll(() => posts.length).toBe(1);
        expect(posts[0]!.navigation).toBe(true);
        expect(posts[0]!.contentType).toContain("application/x-www-form-urlencoded");
        const params = new URLSearchParams(posts[0]!.body);
        for (const name of ["occasion", "budget", "lineUp", ...TEXT_FIELDS]) {
          expect(params.get(name), name).toBe(values[name as keyof typeof values]);
        }
      });
    });

    test.describe("preselecting the occasion (AC5)", () => {
      test("?anlass=<slug> checks that occasion's radio and no other (AC5)", async ({ page }) => {
        const list = occasions();
        const chosen = list[1] ?? list[0]!;
        await page.goto(`/?anlass=${chosen.slug}`);
        await expect(radio(page, "occasion", chosen.slug)).toBeChecked();
        await expect(
          formOf(page).locator('input[type="radio"][name="occasion"]:checked'),
        ).toHaveCount(1);
      });

      test("an unknown slug checks nothing (AC5)", async ({ page }) => {
        await page.goto("/?anlass=not-an-occasion");
        const radios = formOf(page).locator('input[type="radio"][name="occasion"]');
        expect(await radios.count()).toBeGreaterThan(0);
        await expect(
          formOf(page).locator('input[type="radio"][name="occasion"]:checked'),
        ).toHaveCount(0);
      });
    });

    test.describe("with JavaScript: validation errors (AC4)", () => {
      /** Marks the focused summary (support/enquiry-form.ts) and keeps its link targets. */
      async function markSummary(page: Page): Promise<Locator> {
        const { summary, names } = await markFocusedSummary(page);
        lastNames = names;
        return summary;
      }
      let lastNames: (string | null)[] = [];

      /** Whether the field (or its fieldset or a radio) is invalid and tied to a visible message. */
      async function isFlagged(page: Page, name: string): Promise<boolean> {
        return formOf(page).evaluate((form, n) => {
          const els = Array.from(form.querySelectorAll(`[name="${n}"]`));
          const candidates = els.flatMap((e) => {
            const set = (e as HTMLInputElement).type === "radio" ? e.closest("fieldset") : null;
            return set ? [e, set] : [e];
          });
          return candidates.some((c) => {
            if (c.getAttribute("aria-invalid") !== "true") return false;
            const ids = (c.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
            return ids.some((id) => {
              const msg = document.getElementById(id);
              return !!msg && msg.checkVisibility() && (msg.textContent ?? "").trim().length > 0;
            });
          });
        }, name);
      }

      test("an empty form shows a focused summary above it with one link per invalid field (AC4)", async ({
        page,
      }) => {
        await page.goto("/");
        await submit(page).click();
        const summary = await markSummary(page);
        expect([...lastNames].sort()).toEqual([...REQUIRED].sort());
        await expect(summary.locator('a[href^="#"]')).toHaveCount(REQUIRED.length);
      });

      test("each summary link moves focus to its field (AC4)", async ({ page }) => {
        await page.goto("/");
        await submit(page).click();
        const summary = await markSummary(page);
        const links = summary.locator('a[href^="#"]');
        for (let i = 0; i < REQUIRED.length; i++) {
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

      test("each invalid field has aria-invalid and a message tied by aria-describedby (AC4)", async ({
        page,
      }) => {
        await page.goto("/");
        await submit(page).click();
        await markSummary(page);
        for (const name of REQUIRED) expect(await isFlagged(page, name), name).toBe(true);
      });

      test("fields the server calls invalid get the same treatment after valid client input (AC4)", async ({
        page,
      }) => {
        await page.route("**/api/enquiry", (route) =>
          route.fulfill({ status: 400, json: { ok: false, invalid: ["contact", "place"] } }),
        );
        await page.goto("/");
        await fillValid(page);
        await submit(page).click();
        const summary = await markSummary(page);
        expect([...lastNames].sort()).toEqual(["contact", "place"]);
        await expect(summary.locator('a[href^="#"]')).toHaveCount(2);
        expect(await isFlagged(page, "contact")).toBe(true);
        expect(await isFlagged(page, "place")).toBe(true);
        for (const name of ["date", "name"]) expect(await isFlagged(page, name), name).toBe(false);
      });

      test("a past date and an unusable contact are flagged and nothing is sent; today and a phone number are sent (#190 AC2, AC3)", async ({
        page,
      }) => {
        const requests: Request[] = [];
        await page.route("**/api/enquiry", (route) => {
          requests.push(route.request());
          return route.fulfill({ status: 200, json: { ok: true } });
        });
        await page.clock.setFixedTime("2026-08-01T10:00:00Z");
        await page.goto("/");
        await fillValid(page);
        await field(page, "date").fill("31.07.2026");
        await field(page, "contact").fill("nope");
        await field(page, "name").fill("");
        await submit(page).click();
        await markSummary(page);
        expect([...lastNames].sort()).toEqual(["contact", "date", "name"]);
        for (const name of lastNames) expect(await isFlagged(page, name!), name!).toBe(true);

        await field(page, "name").fill("Test Person");
        await field(page, "contact").fill("0711 123456");
        await submit(page).click();
        await markSummary(page);
        expect(lastNames).toEqual(["date"]);
        expect(await isFlagged(page, "date")).toBe(true);
        expect(requests).toHaveLength(0);

        await field(page, "date").fill("01.08.2026");
        await submit(page).click();
        await expect(formOf(page)).toHaveCount(0);
        expect(requests).toHaveLength(1);
        expect(bodyFields(requests[0]!)).toMatchObject({
          date: "01.08.2026",
          contact: "0711 123456",
        });
      });
    });

    test("a successful submission posts JSON-accepting field values and replaces the form with a focused confirmation (AC4)", async ({
      page,
    }) => {
      const requests: Request[] = [];
      await page.route("**/api/enquiry", (route) => {
        requests.push(route.request());
        return route.fulfill({ status: 200, json: { ok: true } });
      });
      await page.goto("/");
      const v = await fillValid(page);
      await submit(page).click();

      await expect(formOf(page)).toHaveCount(0);
      expect(requests).toHaveLength(1);
      const request = requests[0]!;
      expect(request.method()).toBe("POST");
      expect(request.headers()["accept"]).toContain("application/json");
      const sent = bodyFields(request);
      expect(sent["started"]).toMatch(/^\d+$/);
      const started = Number(sent["started"]);
      expect(started).toBeGreaterThan(0);
      expect(started).toBeLessThanOrEqual(Date.now() + 60_000);
      for (const [name, value] of Object.entries(v)) expect(sent[name], name).toBe(value);
      expect(sent["kind"]).toBe("full");
      expect(sent["locale"]).toBe(siteConfig.defaultLocale);

      await expect
        .poll(() =>
          page.evaluate(() => {
            const a = document.activeElement;
            return !!a && !!a.closest("#anfrage") && (a.textContent ?? "").trim().length > 0;
          }),
        )
        .toBe(true);
    });

    test.describe(`at ${width} px (AC6)`, () => {
      for (const path of ["/", "/anfrage/danke/", "/anfrage/fehler/"]) {
        test(`${path} has no horizontal scrolling (AC6)`, async ({ page }) => {
          const response = await page.goto(path);
          expect(response?.status()).toBe(200);
          if (path === "/") await expect(formOf(page)).toHaveCount(1);
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          expect(overflow).toBeLessThanOrEqual(0);
        });
      }

      test("radios, fields and the button are at least 44 x 44 px (AC6)", async ({ page }) => {
        await page.goto("/");
        const sizes = await formOf(page).evaluate((form, pickerInput) => {
          const rect = (el: Element) => el.getBoundingClientRect();
          const controls = Array.from(
            form.querySelectorAll(
              'input:not([type="hidden"]):not([name="homepage"]), textarea, select, button',
            ),
          )
            .filter((el) => !el.matches(pickerInput))
            .filter((el) => el.checkVisibility() || (el as HTMLInputElement).type === "radio");
          return controls.map((el) => {
            const input = el as HTMLInputElement;
            // A radio is operated through its input or its label, whichever is larger.
            const boxes = [el, ...(input.type === "radio" ? Array.from(input.labels ?? []) : [])]
              .filter((e) => e.checkVisibility())
              .map(rect);
            return {
              control: `${el.tagName.toLowerCase()}[name=${input.name}]`,
              width: Math.max(0, ...boxes.map((b) => b.width)),
              height: Math.max(0, ...boxes.map((b) => b.height)),
            };
          });
        }, PICKER_INPUT);
        expect(sizes.length).toBeGreaterThan(0);
        for (const c of sizes) {
          expect(c.width, `${c.control} width`).toBeGreaterThanOrEqual(43.5);
          expect(c.height, `${c.control} height`).toBeGreaterThanOrEqual(43.5);
        }
      });

      test("all text meets 4.5:1 (AC6)", async ({ page }) => {
        await page.goto("/");
        await expect(formOf(page)).toHaveCount(1);
        expect(await lowContrastText(section(page))).toEqual([]);
        for (const path of ["/anfrage/danke/", "/anfrage/fehler/"]) {
          const response = await page.goto(path);
          expect(response?.status(), path).toBe(200);
          expect(await lowContrastText(page.locator("main")), path).toEqual([]);
        }
      });

      test("borders of fields and chips meet 3:1 against their background (AC6)", async ({
        page,
      }) => {
        await page.goto("/");
        const controls = formOf(page).locator(
          `input:not([type="hidden"]):not([type="submit"]):not([name="homepage"]):not([name="occasionOther"]):not(${PICKER_INPUT}), textarea`,
        );
        expect(await controls.count()).toBeGreaterThan(0);
        for (const c of await borderContrasts(controls)) {
          expect(c.ratio, c.control).toBeGreaterThanOrEqual(3);
        }
        // Visible only while the other occasion is chosen (#170 AC2).
        await radio(page, "occasion", otherOccasion()).check();
        await expect(field(page, "occasionOther")).toBeVisible();
        for (const c of await borderContrasts(field(page, "occasionOther"))) {
          expect(c.ratio, c.control).toBeGreaterThanOrEqual(3);
        }
      });
    });
  });
}
