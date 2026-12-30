// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

/**
 * Progressive enhancement of an enquiry form (#55). Without JavaScript the
 * form posts as usual and the endpoint redirects to a result page. With it,
 * validation errors show in an error summary and at the fields, and a sent
 * enquiry is confirmed in place. All visible text is in the HTML; this module
 * only shows, hides and links it. It stays in this site until a
 * second one needs it (ADR 0012).
 *
 * Markup it expects inside `root`:
 * - `form` with the fields; `input[data-enquiry-started]` (the endpoint's
 *   `STARTED_FIELD`) gets the time it was shown;
 * - `[data-enquiry-summary]` before the form, focusable, with a `ul`;
 * - per field name, `[data-error-for="<name>"]` with the message and an `id`;
 * - per field name, `[data-field="<name>"]` with an `id`: the summary links
 *   there (a text control, or the fieldset of a radio group);
 * - `[data-enquiry-failure]`, focusable: shown when sending fails;
 * - `template[data-enquiry-sent]`: its first element replaces the form;
 * - the text fields `date` and `contact`: checked with the endpoint's rules,
 *   which HTML constraints cannot express (#190);
 * - optional, `[data-enquiry-calendar="<name>"]`, hidden, with a button and an
 *   `input[type="date"]`: shown if the browser has `showPicker()` (#170).
 */

import { contactKind } from "./contact";
import { formatIsoDate, isPastDate, parseLocalDate, todayIso } from "./date";

/** Side effects and inputs the enhancement takes from outside. */
export interface EnquiryEnhanceDeps {
  readonly fetch: typeof fetch;
  /** Clock in epoch milliseconds. */
  readonly now: () => number;
  /** The page's query string, e.g. `?anlass=hochzeit`. */
  readonly search: string;
  /** Name of the query parameter that preselects an occasion. Default `anlass`. */
  readonly occasionParam?: string;
}

/** The occasion slug named by `?anlass=` if it is one of `slugs`; otherwise undefined. */
export function preselectedOccasion(
  search: string,
  slugs: readonly string[],
  param = "anlass",
): string | undefined {
  const value = new URLSearchParams(search).get(param);
  return value !== null && slugs.includes(value) ? value : undefined;
}

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** Wires up the enquiry form inside `root`. Does nothing if the markup is incomplete. */
export function enhanceEnquiryForm(root: HTMLElement, deps: EnquiryEnhanceDeps): void {
  const form = root.querySelector("form");
  const summary = root.querySelector<HTMLElement>("[data-enquiry-summary]");
  const summaryList = summary?.querySelector("ul");
  const failure = root.querySelector<HTMLElement>("[data-enquiry-failure]");
  const sent = root.querySelector<HTMLTemplateElement>("template[data-enquiry-sent]");
  if (!form || !summary || !summaryList || !failure || !sent) return;

  const controls = (): Control[] =>
    Array.from(form.elements).filter(
      (el): el is Control =>
        (el instanceof HTMLInputElement ||
          el instanceof HTMLTextAreaElement ||
          el instanceof HTMLSelectElement) &&
        el.name !== "" &&
        el.type !== "hidden",
    );
  const controlsNamed = (name: string) => controls().filter((c) => c.name === name);
  const errorFor = (name: string) =>
    root.querySelector<HTMLElement>(`[data-error-for="${CSS.escape(name)}"]`);

  // Preselect the occasion from the URL, e.g. from an occasion card.
  const occasions = controlsNamed("occasion").filter(
    (c): c is HTMLInputElement => c instanceof HTMLInputElement && c.type === "radio",
  );
  const slug = preselectedOccasion(
    deps.search,
    occasions.map((r) => r.value),
    deps.occasionParam,
  );
  const preselected = occasions.find((r) => r.value === slug);
  if (preselected) preselected.checked = true;

  const started = form.querySelector<HTMLInputElement>("input[data-enquiry-started]");
  if (started) started.value = String(deps.now());

  const localeField = form.elements.namedItem("locale");
  const locale =
    (localeField instanceof HTMLInputElement && localeField.value) || document.documentElement.lang;
  connectCalendar(form, locale, deps.now);

  const isValid = (control: Control): boolean => {
    if (!control.checkValidity()) return false;
    if (control.name === "date") return !isPastDate(control.value, locale, deps.now());
    if (control.name === "contact") return contactKind(control.value) !== undefined;
    return true;
  };

  // The summary replaces the browser's own bubbles; the same constraints apply.
  form.noValidate = true;

  const clear = () => {
    summary.hidden = true;
    failure.hidden = true;
    summaryList.replaceChildren();
    for (const control of controls()) {
      control.removeAttribute("aria-invalid");
      const error = errorFor(control.name);
      if (error) {
        error.hidden = true;
        setDescribedBy(control, error.id, false);
      }
    }
  };

  /** Flags the named fields and shows the summary; false if none of them is in the form. */
  const showInvalid = (names: readonly string[]): boolean => {
    const known = names.flatMap((name) => {
      const error = errorFor(name);
      return error && controlsNamed(name).length > 0 ? [{ name, error }] : [];
    });
    for (const { name, error } of known) {
      error.hidden = false;
      for (const control of controlsNamed(name)) {
        control.setAttribute("aria-invalid", "true");
        setDescribedBy(control, error.id, true);
      }
      const target = root.querySelector<HTMLElement>(`[data-field="${CSS.escape(name)}"]`);
      const link = document.createElement("a");
      link.href = `#${target?.id ?? ""}`;
      link.textContent = error.textContent?.trim() ?? "";
      link.addEventListener("click", (event) => {
        event.preventDefault();
        focusField(name);
      });
      const item = document.createElement("li");
      item.append(link);
      summaryList.append(item);
    }
    if (known.length === 0) return false;
    summary.hidden = false;
    summary.focus();
    return true;
  };

  const focusField = (name: string) => {
    const list = controlsNamed(name);
    const checked = list.find((c) => c instanceof HTMLInputElement && c.checked);
    const control = checked ?? list[0];
    control?.focus();
  };

  const showFailure = () => {
    failure.hidden = false;
    failure.focus();
  };

  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]');

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    clear();
    const invalid = [
      ...new Set(
        controls()
          .filter((c) => !isValid(c))
          .map((c) => c.name),
      ),
    ];
    if (invalid.length > 0) {
      showInvalid(invalid);
      return;
    }
    void send();
  });

  const send = async () => {
    const body = new URLSearchParams();
    for (const [name, value] of new FormData(form)) {
      if (typeof value === "string") body.append(name, value);
    }
    if (submit) submit.disabled = true;
    try {
      const response = await deps.fetch(form.action, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/x-www-form-urlencoded",
        },
        body,
      });
      const result = (await response.json().catch(() => null)) as {
        ok?: unknown;
        invalid?: unknown;
      } | null;
      if (response.ok && result?.ok === true) {
        const confirmation = sent.content.firstElementChild?.cloneNode(true);
        if (confirmation instanceof HTMLElement) {
          summary.hidden = true;
          form.replaceWith(confirmation);
          confirmation.focus();
          return;
        }
      }
      const invalid = Array.isArray(result?.invalid)
        ? result.invalid.filter((n): n is string => typeof n === "string")
        : [];
      if (response.status === 400 && showInvalid(invalid)) return;
      showFailure();
    } catch {
      showFailure();
    } finally {
      if (submit) submit.disabled = false;
    }
  };
}

/**
 * Shows the calendar button and lets it open the browser's date picker. A
 * date already typed is preselected there, days before today are not offered;
 * a picked date replaces the text in the locale's format. Without `showPicker()` it stays hidden.
 */
function connectCalendar(form: HTMLFormElement, locale: string, now: () => number): void {
  const calendar = form.querySelector<HTMLElement>("[data-enquiry-calendar]");
  const button = calendar?.querySelector("button");
  const picker = calendar?.querySelector<HTMLInputElement>('input[type="date"]');
  const text = form.elements.namedItem(calendar?.dataset["enquiryCalendar"] ?? "");
  if (!calendar || !button || !picker || !(text instanceof HTMLInputElement)) return;
  if (!("showPicker" in HTMLInputElement.prototype)) return;

  button.addEventListener("click", () => {
    const typed = parseLocalDate(text.value, locale);
    picker.min = todayIso(now());
    picker.value = typed < picker.min ? "" : typed;
    try {
      picker.showPicker();
    } catch {
      // The browser refuses, e.g. in a cross-origin frame: typing still works.
    }
  });
  picker.addEventListener("change", () => {
    // Clearing the picker keeps what the visitor typed.
    if (picker.value !== "") text.value = formatIsoDate(picker.value, locale);
  });
  calendar.hidden = false;
}

/** Adds or removes `id` in the control's `aria-describedby`, keeping other ids. */
function setDescribedBy(control: Element, id: string, on: boolean): void {
  const ids = (control.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  const next = on ? [...new Set([...ids, id])] : ids.filter((x) => x !== id);
  if (next.length > 0) control.setAttribute("aria-describedby", next.join(" "));
  else control.removeAttribute("aria-describedby");
}
