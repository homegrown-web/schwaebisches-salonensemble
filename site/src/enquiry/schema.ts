// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { z } from "astro/zod";
import { contactKind } from "./contact";
import { isPastDate } from "./date";

/** Maximum length in characters of each text field; forms use them as `maxlength`. */
export const ENQUIRY_LIMITS = {
  occasionOther: 100,
  name: 100,
  contact: 254,
  date: 100,
  place: 150,
  guests: 50,
  message: 2000,
} as const;

/** The values a site allows for its choice fields. Option values, not labels. */
export interface EnquiryOptions {
  /** Occasion slugs, e.g. `hochzeit`. */
  readonly occasions: readonly string[];
  /** Value of the choice "another occasion"; only with it is `occasionOther` kept. */
  readonly otherOccasion?: string;
  /** Budget range values. */
  readonly budgets: readonly string[];
  /** Line-up values. */
  readonly lineUps: readonly string[];
  /** Music style values; a visitor may choose several. */
  readonly musicStyles?: readonly string[];
  /**
   * Locales the site serves; the enquiry names the visitor's locale. List the
   * default locale first: the handler falls back to it for the result pages
   * when a request has no valid locale.
   */
  readonly locales: readonly string[];
}

/** Fields of the form that hold several values (a repeated key in the form body). */
export const ENQUIRY_LIST_FIELDS = ["musicStyle"] as const;

/** A validated enquiry. */
export interface Enquiry {
  readonly locale: string;
  readonly occasion: string;
  readonly date: string;
  readonly place: string;
  readonly name: string;
  /** An email address or a phone number, as typed. */
  readonly contact: string;
  /** The visitor's own words for the other occasion. */
  readonly occasionOther?: string | undefined;
  readonly guests?: string | undefined;
  readonly budget?: string | undefined;
  readonly lineUp?: string | undefined;
  readonly musicStyle?: readonly string[] | undefined;
  readonly message?: string | undefined;
}

/** The fields a visitor fills in: all but the hidden `locale`. */
export type EnquiryField = Exclude<keyof Enquiry, "locale">;

/**
 * Builds the enquiry schema, shared by form and endpoint. Text fields are
 * trimmed; an empty optional field or list counts as absent. `occasionOther`
 * is dropped unless the other occasion was chosen: the form hides the field
 * then, but a hidden field is still posted. A complete date before today is
 * rejected; `now` is the clock in epoch milliseconds.
 */
export function createEnquirySchema(
  options: EnquiryOptions,
  now: () => number = Date.now,
): z.ZodType<Enquiry> {
  const text = (max: number) => z.string().trim().min(1).max(max);
  const optional = (field: z.ZodType<string>) =>
    z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      field.optional(),
    );
  const oneOf = (values: readonly string[]) =>
    z.string().refine((value) => values.includes(value), { message: "Unknown value" });

  return z
    .object({
      locale: oneOf(options.locales),
      occasion: oneOf(
        options.otherOccasion === undefined
          ? options.occasions
          : [...options.occasions, options.otherOccasion],
      ),
      occasionOther: optional(text(ENQUIRY_LIMITS.occasionOther)),
      date: text(ENQUIRY_LIMITS.date),
      place: text(ENQUIRY_LIMITS.place),
      guests: optional(text(ENQUIRY_LIMITS.guests)),
      budget: optional(oneOf(options.budgets)),
      lineUp: optional(oneOf(options.lineUps)),
      musicStyle: z
        .array(oneOf(options.musicStyles ?? []))
        .transform((values) => (values.length > 0 ? [...new Set(values)] : undefined))
        .optional(),
      name: text(ENQUIRY_LIMITS.name),
      contact: text(ENQUIRY_LIMITS.contact).refine((value) => contactKind(value) !== undefined, {
        message: "Neither an email address nor a phone number",
      }),
      message: optional(text(ENQUIRY_LIMITS.message)),
    } satisfies Record<keyof Enquiry, z.ZodType>)
    .refine(
      ({ date, locale }: { date?: unknown; locale?: unknown }) =>
        typeof date !== "string" ||
        typeof locale !== "string" ||
        !options.locales.includes(locale) ||
        !isPastDate(date, locale, now()),
      {
        path: ["date"],
        message: "Date in the past",
        // The date is also checked if other fields are invalid, so the visitor
        // sees every error at once. The values may then be missing.
        when: () => true,
      },
    )
    .transform((enquiry): Enquiry => {
      if (enquiry.occasion === options.otherOccasion) return enquiry;
      const { occasionOther: _hidden, ...rest } = enquiry;
      return rest;
    });
}
