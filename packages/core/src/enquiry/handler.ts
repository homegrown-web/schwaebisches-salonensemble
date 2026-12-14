// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import type { EnquiryKind, EnquiryOptions } from "./schema";

/** One composed mail. The handler never sends anything else. */
export interface EnquiryMail {
  readonly to: string;
  readonly from: string;
  /** The visitor's email address. */
  readonly replyTo: string;
  readonly subject: string;
  readonly text: string;
}

/** Sends one mail; rejects on failure. Injected so the handler stays testable. */
export type MailSender = (mail: EnquiryMail) => Promise<void>;

/** Labels of the mail to the site owner, in the owner's language. */
export interface EnquiryMailText {
  /** Subject label per form, followed by `: <occasion>`. */
  readonly subject: Readonly<Record<EnquiryKind, string>>;
  /** Label per submitted field name (`occasion`, `date`, …). */
  readonly fields: Readonly<Record<string, string>>;
  /** Label of the visitor's locale line. */
  readonly locale: string;
}

/** Everything the handler needs from outside. */
export interface EnquiryHandlerDeps {
  readonly options: EnquiryOptions;
  readonly send: MailSender;
  /** Recipient; an empty value counts as a failed send. */
  readonly to: string;
  /** Sender address; an empty value counts as a failed send. */
  readonly from: string;
  /** Put before every subject, e.g. `[DEV] ` on the dev Worker. */
  readonly subjectPrefix: string;
  /** Clock in epoch milliseconds. */
  readonly now: () => number;
  /** Rate limiter: resolves `false` when the client key is over its limit. */
  readonly allow: (key: string) => Promise<boolean>;
  /** Logs an event; never receives form contents. */
  readonly log: (event: string, detail: Readonly<Record<string, string>>) => void;
  /** Paths of the static result pages for a locale (no-JavaScript requests). */
  readonly pages: (locale: string) => { readonly success: string; readonly error: string };
  readonly mailText: EnquiryMailText;
  /** Minimum time between the form's `started` stamp and the POST. Default 3000 ms. */
  readonly minFillMs?: number;
  /** Largest accepted request body. Default 16 KiB. */
  readonly maxBodyBytes?: number;
}

/** Name of the hidden field that must stay empty. */
export const HONEYPOT_FIELD = "homepage";
/** Name of the hidden field with the epoch-ms time the form was shown (set by JavaScript). */
export const STARTED_FIELD = "started";

/**
 * Builds the request handler of `POST /api/enquiry`. Form-encoded or
 * multipart bodies; a request whose `Accept` header contains
 * `application/json` gets JSON, any other a 303 redirect to a result page.
 */
export function createEnquiryHandler(
  deps: EnquiryHandlerDeps,
): (request: Request) => Promise<Response> {
  void deps;
  throw new Error("not implemented");
}
