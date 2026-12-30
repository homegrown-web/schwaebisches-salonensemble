// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

/**
 * What a visitor typed as contact (#190): an email address, a phone number
 * (6 to 16 digits with the usual separators,
 * typographic dashes of pasted numbers included) or neither. Shared by the form
 * and the endpoint, so both apply the same rule.
 */
export function contactKind(value: string): "email" | "phone" | undefined {
  const contact = value.trim();
  if (EMAIL.test(contact)) return "email";
  const digits = contact.replace(/\D/g, "").length;
  return /^[\d\s+()/.\u2010-\u2015-]+$/.test(contact) && digits >= 6 && digits <= 16
    ? "phone"
    : undefined;
}

/** The pattern of `z.email()`, written out because the browser code loads no zod. */
const EMAIL = /^(?!\.)(?!.*\.\.)([\w'+\-.]*)[\w+-]@([a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$/i;
