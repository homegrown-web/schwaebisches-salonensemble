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

/** The two forms that post to the endpoint. */
export type EnquiryKind = "full" | "short";

/** Short form: four required fields. */
export interface ShortEnquiry {
  readonly kind: "short";
  readonly locale: string;
  readonly occasion: string;
  readonly date: string;
  readonly place: string;
  /** An email address or a phone number, as typed. */
  readonly contact: string;
}

/** Fields of the full form that hold several values (a repeated key in the form body). */
export const ENQUIRY_LIST_FIELDS = ["musicStyle"] as const;

/** Full form: the short form's fields plus contact, details and an optional message. */
export interface FullEnquiry {
  readonly kind: "full";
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

/** The fields a visitor fills in: all but the hidden `kind` and `locale`. */
export type EnquiryField = Exclude<keyof FullEnquiry, "kind" | "locale">;

/** A validated enquiry of either form. */
export type Enquiry = ShortEnquiry | FullEnquiry;

/**
 * Builds the shared enquiry schema, discriminated on `kind`. Text fields are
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

  const common = {
    locale: oneOf(options.locales),
    occasion: oneOf(
      options.otherOccasion === undefined
        ? options.occasions
        : [...options.occasions, options.otherOccasion],
    ),
    date: text(ENQUIRY_LIMITS.date),
    place: text(ENQUIRY_LIMITS.place),
    contact: text(ENQUIRY_LIMITS.contact).refine((value) => contactKind(value) !== undefined, {
      message: "Neither an email address nor a phone number",
    }),
  };
  // `when`: the date is also checked if other fields are invalid, so the
  // visitor sees every error at once. The values may then be missing.
  const dateRule = {
    path: ["date"],
    message: "Date in the past",
    when: () => true,
  };
  const dateIsAhead = ({ date, locale }: { date?: unknown; locale?: unknown }) =>
    typeof date !== "string" ||
    typeof locale !== "string" ||
    !options.locales.includes(locale) ||
    !isPastDate(date, locale, now());

  const short = z.object({ kind: z.literal("short"), ...common }).refine(dateIsAhead, dateRule);
  const full = z
    .object({
      kind: z.literal("full"),
      ...common,
      name: text(ENQUIRY_LIMITS.name),
      occasionOther: optional(text(ENQUIRY_LIMITS.occasionOther)),
      guests: optional(text(ENQUIRY_LIMITS.guests)),
      budget: optional(oneOf(options.budgets)),
      lineUp: optional(oneOf(options.lineUps)),
      musicStyle: z
        .array(oneOf(options.musicStyles ?? []))
        .transform((values) => (values.length > 0 ? [...new Set(values)] : undefined))
        .optional(),
      message: optional(text(ENQUIRY_LIMITS.message)),
      // The result is cast below: this keeps the type and the schema in step.
    } satisfies Record<keyof FullEnquiry, z.ZodType>)
    .refine(dateIsAhead, dateRule);
  return z.discriminatedUnion("kind", [short, full]).transform((enquiry) => {
    if (enquiry.kind === "short" || enquiry.occasion === options.otherOccasion) return enquiry;
    const { occasionOther: _hidden, ...rest } = enquiry;
    return rest;
  }) as z.ZodType<Enquiry>;
}
