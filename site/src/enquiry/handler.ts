// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { contactKind } from "./contact";
import {
  ENQUIRY_LIST_FIELDS,
  createEnquirySchema,
  type Enquiry,
  type EnquiryField,
  type EnquiryKind,
  type EnquiryOptions,
} from "./schema";

/** One composed mail. The handler never sends anything else. */
export interface EnquiryMail {
  readonly to: string;
  readonly from: string;
  /** The visitor's email address; absent if they left a phone number. */
  readonly replyTo?: string;
  readonly subject: string;
  readonly text: string;
}

/** Sends one mail; rejects on failure. Injected so the handler stays testable. */
export type MailSender = (mail: EnquiryMail) => Promise<void>;

/** Labels of the mail to the site owner, in the owner's language. */
export interface EnquiryMailText {
  /** Subject label per form, followed by `: <occasion>`. */
  readonly subject: Readonly<Record<EnquiryKind, string>>;
  /** Label per field; the mail lists them in this order. */
  readonly fields: Readonly<Record<EnquiryField, string>>;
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

const DEFAULT_MIN_FILL_MS = 3000;
const DEFAULT_MAX_BODY_BYTES = 16 * 1024;

/** Thrown inside `readCapped` when the body grows past the limit. */
class TooLarge extends Error {}

/**
 * Builds the request handler of `POST /api/enquiry`. Form-encoded or
 * multipart bodies; a request whose `Accept` header contains
 * `application/json` gets JSON, any other a 303 redirect to a result page.
 * Order: method, size, rate limit, spam checks, validation, one send attempt.
 */
export function createEnquiryHandler(
  deps: EnquiryHandlerDeps,
): (request: Request) => Promise<Response> {
  const schema = createEnquirySchema(deps.options, deps.now);
  const minFillMs = deps.minFillMs ?? DEFAULT_MIN_FILL_MS;
  const maxBodyBytes = deps.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
  const defaultLocale = deps.options.locales[0] ?? "";

  return async (request) => {
    if (request.method !== "POST") {
      return new Response(null, { status: 405, headers: { allow: "POST" } });
    }
    const declared = Number(request.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > maxBodyBytes) {
      return new Response(null, { status: 413 });
    }
    let body: Uint8Array<ArrayBuffer>;
    try {
      body = await readCapped(request, maxBodyBytes);
    } catch (error) {
      if (error instanceof TooLarge) return new Response(null, { status: 413 });
      throw error;
    }
    if (!(await deps.allow(request.headers.get("cf-connecting-ip") ?? "unknown"))) {
      return new Response(null, { status: 429 });
    }

    const { fields, lists } = await parseFields(body, request.headers.get("content-type"));
    const json = (request.headers.get("accept") ?? "").includes("application/json");
    const locale = deps.options.locales.includes(fields["locale"] ?? "")
      ? (fields["locale"] as string)
      : defaultLocale;
    const pages = deps.pages(locale);
    const success = () =>
      json ? jsonResponse(200, { ok: true }) : redirect(request, pages.success);
    const failure = (status: number, extra: Record<string, unknown> = {}) =>
      json ? jsonResponse(status, { ok: false, ...extra }) : redirect(request, pages.error);

    if (isSpam(fields, deps.now(), minFillMs)) return success();

    const result = schema.safeParse({ ...fields, ...lists });
    if (!result.success) {
      const invalid = [...new Set(result.error.issues.map((issue) => String(issue.path[0] ?? "")))];
      return failure(400, { invalid });
    }

    const enquiry = result.data;
    try {
      if (deps.to === "" || deps.from === "") throw new NotConfigured();
      await deps.send({
        to: deps.to,
        from: deps.from,
        ...(contactKind(enquiry.contact) === "email" && { replyTo: enquiry.contact }),
        subject: `${deps.subjectPrefix}${deps.mailText.subject[enquiry.kind]}: ${enquiry.occasion}`,
        text: mailBody(enquiry, deps.mailText),
      });
    } catch (error) {
      deps.log("enquiry.mail_failed", {
        kind: enquiry.kind,
        error: error instanceof Error ? error.name : "unknown",
      });
      return failure(502);
    }
    return success();
  };
}

/** Recipient or sender missing in the Worker's configuration. */
class NotConfigured extends Error {
  override name = "NotConfigured";
}

/** Reads the body, but stops and throws `TooLarge` as soon as it passes `max` bytes. */
async function readCapped(request: Request, max: number): Promise<Uint8Array<ArrayBuffer>> {
  if (request.body === null) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new TooLarge();
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/**
 * Text fields of a form body: the first value per name, and every value of
 * the list fields. Files and unreadable bodies are ignored.
 */
async function parseFields(
  body: Uint8Array<ArrayBuffer>,
  contentType: string | null,
): Promise<{ fields: Record<string, string>; lists: Record<string, string[]> }> {
  const fields: Record<string, string> = {};
  const lists: Record<string, string[]> = {};
  try {
    const data = await new Response(body, {
      headers: { "content-type": contentType ?? "" },
    }).formData();
    for (const [name, value] of data) {
      if (typeof value === "string" && !(name in fields)) fields[name] = value;
    }
    for (const name of ENQUIRY_LIST_FIELDS) {
      lists[name] = data.getAll(name).filter((value) => typeof value === "string");
    }
  } catch {
    // Not a form body: validation reports the missing fields.
  }
  return { fields, lists };
}

/**
 * Honeypot filled, or a fill-time stamp that is not a number or younger than
 * the minimum. A stamp in the future (the visitor's clock runs ahead) is not
 * held against the visitor.
 */
function isSpam(fields: Record<string, string>, now: number, minFillMs: number): boolean {
  if ((fields[HONEYPOT_FIELD] ?? "") !== "") return true;
  const stamp = fields[STARTED_FIELD];
  if (stamp === undefined || stamp === "") return false;
  const started = Number(stamp);
  if (!Number.isFinite(started)) return true;
  const elapsed = now - started;
  return elapsed >= 0 && elapsed < minFillMs;
}

/** One line per submitted field in label order, several values separated by commas. The visitor's locale is not part of the mail. */
function mailBody(enquiry: Enquiry, text: EnquiryMailText): string {
  const values = enquiry as unknown as Readonly<
    Record<string, string | readonly string[] | undefined>
  >;
  const lines = Object.entries(text.fields)
    .filter(([name]) => values[name] !== undefined)
    .map(([name, label]) => `${label}: ${[values[name]].flat().join(", ")}`);
  return `${lines.join("\n")}\n`;
}

function redirect(request: Request, path: string): Response {
  return new Response(null, {
    status: 303,
    headers: { location: new URL(path, request.url).toString() },
  });
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}
