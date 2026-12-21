// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { formatIsoDate, parseLocalDate } from "./date";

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
