// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { fillNextYear, formatIsoDate, isPastDate, parseLocalDate, todayIso } from "./date";

describe("formatIsoDate (#170 AC5)", () => {
  it("writes a picked date in the locale's format", () => {
    expect(formatIsoDate("2026-09-14", "de")).toBe("14.09.2026");
    expect(formatIsoDate("2027-01-02", "de")).toBe("02.01.2027");
  });
});

describe("parseLocalDate (#170 AC5)", () => {
  it("reads a typed date with and without leading zeros", () => {
    expect(parseLocalDate("14.9.2026", "de")).toBe("2026-09-14");
    expect(parseLocalDate("14.09.2026", "de")).toBe("2026-09-14");
  });

  it.each(["Herbst 2026", "noch offen", ""])("gives nothing for the other text %j", (text) => {
    expect(parseLocalDate(text, "de")).toBe("");
  });

  it.each(["14.09.26", "14.9.26"])("reads the two-digit year of %j as 20xx", (text) => {
    expect(parseLocalDate(text, "de")).toBe("2026-09-14");
  });

  it("reads a date typed with spaces after the dots", () => {
    expect(parseLocalDate("14. 9. 2026", "de")).toBe("2026-09-14");
  });

  it.each(["14.09.6", "14.09.202"])("gives nothing for the unfinished year of %j", (text) => {
    expect(parseLocalDate(text, "de")).toBe("");
  });

  it("gives nothing for a day the calendar does not have", () => {
    expect(parseLocalDate("31.02.2026", "de")).toBe("");
    expect(parseLocalDate("29.02.2027", "de")).toBe("");
    expect(parseLocalDate("29.02.2028", "de")).toBe("2028-02-29");
  });
});

describe("todayIso (#190 AC1, AC2)", () => {
  it.each([
    ["summer time", "2026-07-31T21:59:59Z", "2026-07-31"],
    ["summer time", "2026-07-31T22:00:00Z", "2026-08-01"],
    ["winter time", "2026-12-31T22:59:59Z", "2026-12-31"],
    ["winter time", "2026-12-31T23:00:00Z", "2027-01-01"],
  ])("changes the day at midnight in Berlin, %s: %s is %s", (_season, instant, day) => {
    expect(todayIso(Date.parse(instant))).toBe(day);
  });
});

describe("isPastDate (#190 AC2)", () => {
  const now = Date.parse("2026-09-30T22:30:00Z"); // 1 October, 00:30 in Berlin

  it.each(["30.09.2026", "30.9.26", "30. 9. 2026"])("is true for the past date %j", (text) => {
    expect(isPastDate(text, "de", now)).toBe(true);
  });

  it.each(["01.10.2026", "2.10.2026"])("is false for today or later: %j", (text) => {
    expect(isPastDate(text, "de", now)).toBe(false);
  });

  it.each(["Herbst 2020", "noch offen", "am 14.09. oder später", "14.09.", "31.02.2026", ""])(
    "is false for %j, which is no complete date",
    (text) => {
      expect(isPastDate(text, "de", now)).toBe(false);
    },
  );
});

describe("fillNextYear (#192 AC1)", () => {
  it.each([
    ["2026-12-31T22:59:59Z", "2027"],
    ["2026-12-31T23:00:00Z", "2028"],
  ])("fills every marker with the year after Berlin's current one: at %s it is %s", (now, year) => {
    expect(fillNextYear("am 1.2.{{NEXT_YEAR}} oder Mai {{NEXT_YEAR}}", Date.parse(now))).toBe(
      `am 1.2.${year} oder Mai ${year}`,
    );
  });

  it("leaves text without the marker unchanged", () => {
    expect(fillNextYear("ca. 80 {{OTHER}}", 0)).toBe("ca. 80 {{OTHER}}");
  });
});
