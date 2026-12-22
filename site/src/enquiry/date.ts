// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

/** Dates of the enquiry form (#170, #190): ISO in the picker, the locale's format in the text field. */

const format = (locale: string) =>
  new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });

/** `2026-09-14` in the locale's numeric format, e.g. `14.09.2026` for `de`. */
export function formatIsoDate(iso: string, locale: string): string {
  return format(locale).format(new Date(`${iso}T00:00:00Z`));
}

/**
 * ISO date of a numeric date typed in the locale's order; `""` for any other
 * text. A two-digit year means 20xx: enquiries are about coming events.
 */
export function parseLocalDate(text: string, locale: string): string {
  const numbers = /^(\d{1,4})\D\s*(\d{1,2})\D\s*(\d{1,4})$/.exec(text.trim())?.slice(1);
  if (!numbers) return "";
  const order = format(locale)
    .formatToParts(0)
    .map((part) => part.type)
    .filter((type) => type !== "literal");
  const part = (type: "year" | "month" | "day") => numbers[order.indexOf(type)] ?? "";
  const typedYear = part("year");
  const year = typedYear.length === 2 ? `20${typedYear}` : typedYear;
  if (year.length !== 4) return "";
  const iso = `${year}-${part("month").padStart(2, "0")}-${part("day").padStart(2, "0")}`;
  // A day the calendar does not have (31 February) is invalid or rolls over.
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : "";
}

/** Today's ISO date in Germany, where the enquiries are answered. `now` in epoch milliseconds. */
export function todayIso(now: number): string {
  const parts = new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Berlin",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** Whether the text is a complete numeric date before today; free text never is. */
export function isPastDate(text: string, locale: string, now: number): boolean {
  const iso = parseLocalDate(text, locale);
  return iso !== "" && iso < todayIso(now);
}

/** Fills `{{NEXT_YEAR}}` with the year after the current one in Germany, so an example date stays ahead (#192). */
export function fillNextYear(text: string, now: number): string {
  const nextYear = String(Number(todayIso(now).slice(0, 4)) + 1);
  return text.replaceAll("{{NEXT_YEAR}}", nextYear);
}
