// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { z } from "astro/zod";

/** Maximum length in characters of each text field; forms use them as `maxlength`. */
export const ENQUIRY_LIMITS = {
  name: 100,
  email: 254,
  date: 100,
  place: 150,
  guests: 50,
  message: 2000,
} as const;

/** The values a site allows for its choice fields. Option values, not labels. */
export interface EnquiryOptions {
  /** Occasion slugs, e.g. `hochzeit`. */
  readonly occasions: readonly string[];
  /** Budget range values. */
  readonly budgets: readonly string[];
  /** Line-up values. */
  readonly lineUps: readonly string[];
  /**
   * Locales the site serves; the enquiry names the visitor's locale. List the
   * default locale first: the handler falls back to it for the result pages
   * when a request has no valid locale.
   */
  readonly locales: readonly string[];
}

/** The two forms that post to the endpoint. */
export type EnquiryKind = "full" | "short";

/** Short form: four required fields. */
export interface ShortEnquiry {
  readonly kind: "short";
  readonly locale: string;
  readonly occasion: string;
  readonly date: string;
  readonly place: string;
  readonly email: string;
}

/** Full form: the short form's fields plus contact, details and an optional message. */
export interface FullEnquiry {
  readonly kind: "full";
  readonly locale: string;
  readonly occasion: string;
  readonly date: string;
  readonly place: string;
  readonly name: string;
  readonly email: string;
  readonly guests?: string | undefined;
  readonly budget?: string | undefined;
  readonly lineUp?: string | undefined;
  readonly message?: string | undefined;
}

/** A validated enquiry of either form. */
export type Enquiry = ShortEnquiry | FullEnquiry;

/**
 * Builds the shared enquiry schema, discriminated on `kind`. Text fields are
 * trimmed; an empty optional field counts as absent.
 */
export function createEnquirySchema(options: EnquiryOptions): z.ZodType<Enquiry> {
  const text = (max: number) => z.string().trim().min(1).max(max);
  const optional = (field: z.ZodType<string>) =>
    z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      field.optional(),
    );
  const oneOf = (values: readonly string[]) =>
    z.string().refine((value) => values.includes(value), { message: "Unknown value" });

  const common = {
    locale: oneOf(options.locales),
    occasion: oneOf(options.occasions),
    date: text(ENQUIRY_LIMITS.date),
    place: text(ENQUIRY_LIMITS.place),
    email: z.string().trim().max(ENQUIRY_LIMITS.email).pipe(z.email()),
  };
  const short = z.object({ kind: z.literal("short"), ...common });
  const full = z.object({
    kind: z.literal("full"),
    ...common,
    name: text(ENQUIRY_LIMITS.name),
    guests: optional(text(ENQUIRY_LIMITS.guests)),
    budget: optional(oneOf(options.budgets)),
    lineUp: optional(oneOf(options.lineUps)),
    message: optional(text(ENQUIRY_LIMITS.message)),
  });
  return z.discriminatedUnion("kind", [short, full]) as z.ZodType<Enquiry>;
}
