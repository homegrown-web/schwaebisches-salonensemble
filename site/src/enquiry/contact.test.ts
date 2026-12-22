// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { contactKind } from "./contact";

describe("contactKind (#190 AC3)", () => {
  it.each(["erika@example.org", "  erika@example.org "])(
    "reads %j as an email address",
    (value) => {
      expect(contactKind(value)).toBe("email");
    },
  );

  it.each(["0711 123456", "+49 (0)711 / 12 34-56", " 0711.123456 ", "123456", "1234567890123456"])(
    "reads %j as a phone number",
    (value) => {
      expect(contactKind(value)).toBe("phone");
    },
  );

  it.each([
    "",
    "  ",
    "nope",
    "name@",
    "12345",
    "12345678901234567",
    "+ ( ) / . -",
    "0711 123456 abends",
  ])("reads %j as neither", (value) => {
    expect(contactKind(value)).toBeUndefined();
  });
});
