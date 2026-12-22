// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";
import {
  HONEYPOT_FIELD,
  STARTED_FIELD,
  createEnquiryHandler,
  type EnquiryHandlerDeps,
  type EnquiryMail,
} from "./handler";

const NOW = 1_800_000_000_000; // 15 January 2027, 09:00 in Berlin
const PAGES = { success: "/danke/", error: "/fehler/" };
const MAIL_TEXT = {
  subject: { full: "Anfrage", short: "Kurzanfrage" },
  fields: {
    occasion: "Anlass",
    date: "Datum",
    place: "Ort",
    guests: "Gäste",
    budget: "Budget",
    lineUp: "Besetzung",
    name: "Name",
    contact: "E-Mail oder Telefon",
    message: "Nachricht",
    occasionOther: "Welcher Anlass",
    musicStyle: "Musikstil",
  },
};

const full = {
  kind: "full",
  locale: "de",
  occasion: "hochzeit",
  date: "12. Juni 2027",
  place: "Zebrastraße 77",
  name: "Quirin Quark",
  contact: "quirin@example.org",
  guests: "83",
  budget: "klein",
  lineUp: "duo",
  message: "Bitte Walzer spielen",
};
const short = {
  kind: "short",
  locale: "de",
  occasion: "konzert",
  date: "Herbst 2027",
  place: "Tübingen",
  contact: "kurz@example.org",
};

function setup(overrides: Partial<EnquiryHandlerDeps> = {}) {
  const send = vi.fn<(mail: EnquiryMail) => Promise<void>>(async () => {});
  const allow = vi.fn(async (_key: string) => true);
  const log = vi.fn();
  const handler = createEnquiryHandler({
    options: {
      occasions: ["hochzeit", "konzert"],
      budgets: ["klein", "gross"],
      lineUps: ["duo", "trio"],
      locales: ["de"],
    },
    send,
    to: "owner@example.test",
    from: "site@example.test",
    subjectPrefix: "",
    now: () => NOW,
    allow,
    log,
    pages: () => PAGES,
    mailText: MAIL_TEXT,
    minFillMs: 3000,
    maxBodyBytes: 4096,
    ...overrides,
  });
  return { handler, send, allow, log };
}

function post(
  fields: Record<string, string> | [string, string][],
  json = false,
  headers: HeadersInit = {},
) {
  return new Request("https://example.test/api/enquiry", {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "cf-connecting-ip": "203.0.113.7",
      ...(json ? { accept: "application/json" } : {}),
      ...headers,
    },
    body: new URLSearchParams(fields).toString(),
  });
}

const locationPath = (response: Response) =>
  new URL(response.headers.get("location") ?? "", "https://example.test").pathname;

describe("enquiry handler", () => {
  it.each([
    ["full", full],
    ["short", short],
  ])("sends one mail for a valid %s enquiry (AC1)", async (kind, fields) => {
    const { handler, send } = setup();
    await handler(post(fields));
    expect(send).toHaveBeenCalledTimes(1);
    const mail = send.mock.calls[0]![0];
    expect(mail.to).toBe("owner@example.test");
    expect(mail.replyTo).toBe(fields.contact);
    expect(mail.subject).toContain(MAIL_TEXT.subject[kind as "full" | "short"]);
    expect(mail.subject).toContain(fields.occasion);
    for (const [name, value] of Object.entries(fields)) {
      if (name === "kind" || name === "locale") continue;
      expect(mail.text).toContain(value);
    }
  });

  it("lists the labelled form fields and no locale line (#172 AC1)", async () => {
    const { handler, send } = setup({
      options: {
        occasions: ["hochzeit", "konzert"],
        budgets: ["klein", "gross"],
        lineUps: ["duo", "trio"],
        locales: ["de", "en"],
      },
    });
    await handler(post({ ...full, locale: "en" }));
    const lines = send.mock.calls[0]![0].text.split("\n").map((line) => line.trim());
    for (const [name, value] of Object.entries(full)) {
      if (name === "kind" || name === "locale") continue;
      const label = MAIL_TEXT.fields[name as keyof typeof MAIL_TEXT.fields];
      expect(lines.some((line) => line.includes(label) && line.includes(value))).toBe(true);
    }
    expect(lines.filter((line) => /:\s*en$/.test(line))).toEqual([]);
  });

  it("puts the subject prefix before the subject (AC6)", async () => {
    const { handler, send } = setup({ subjectPrefix: "[DEV] " });
    await handler(post(short));
    expect(send.mock.calls[0]![0].subject.startsWith("[DEV]")).toBe(true);
  });

  it("redirects a request without JavaScript to the success page with 303 (AC1)", async () => {
    const { handler } = setup();
    const response = await handler(post(full));
    expect(response.status).toBe(303);
    expect(locationPath(response)).toBe(PAGES.success);
  });

  it("answers a JSON request with 200 and a JSON body (AC1)", async () => {
    const { handler } = setup();
    const response = await handler(post(full, true));
    expect(response.status).toBe(200);
    const parsed: unknown = JSON.parse(await response.text());
    expect(parsed).toBeDefined();
  });

  describe.each([
    ["missing required field", { ...short, place: "" }, "place"],
    ["unusable contact", { ...short, contact: "nope" }, "contact"],
    ["past date (#190 AC2, AC5)", { ...short, date: "14.01.2027" }, "date"],
    ["over the length limit", { ...full, name: "x".repeat(101) }, "name"],
    ["unknown occasion", { ...short, occasion: "unbekannt" }, "occasion"],
    ["unknown budget", { ...full, budget: "unbekannt" }, "budget"],
  ])("with %s", (_label, fields, field) => {
    it("sends nothing and redirects to the error page with 303 (AC2)", async () => {
      const { handler, send } = setup();
      const response = await handler(post(fields));
      expect(send).not.toHaveBeenCalled();
      expect(response.status).toBe(303);
      expect(locationPath(response)).toBe(PAGES.error);
    });

    it("answers a JSON request with 400 naming the invalid field (AC2)", async () => {
      const { handler, send } = setup();
      const response = await handler(post(fields, true));
      expect(send).not.toHaveBeenCalled();
      expect(response.status).toBe(400);
      expect(await response.text()).toContain(field);
    });
  });

  it("names exactly the past date and the unusable contact (#190 AC2, AC3)", async () => {
    const invalidOf = async (fields: Record<string, string>) => {
      const response = await setup().handler(post(fields, true));
      expect(response.status).toBe(400);
      return ((await response.json()) as { invalid: string[] }).invalid;
    };
    for (const fields of [full, short]) {
      expect(await invalidOf({ ...fields, date: "14.01.2027" })).toEqual(["date"]);
      expect(await invalidOf({ ...fields, contact: "nope" })).toEqual(["contact"]);
      const both = await invalidOf({ ...fields, date: "14.01.2027", contact: "nope" });
      expect(both.sort()).toEqual(["contact", "date"]);
    }
  });

  it("sends an enquiry for today (#190 AC2)", async () => {
    const { handler, send } = setup();
    await handler(post({ ...short, date: "15.01.2027" }));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["full", full],
    ["short", short],
  ])(
    "mails a phone number of the %s form as typed, without a reply address (#190 AC3, AC4, AC5)",
    async (_kind, fields) => {
      const { handler, send } = setup();
      const response = await handler(post({ ...fields, contact: " +49 (0)711 / 12 34-56 " }));
      expect(locationPath(response)).toBe(PAGES.success);
      expect(send).toHaveBeenCalledTimes(1);
      const mail = send.mock.calls[0]![0];
      expect(mail.text).toContain("+49 (0)711 / 12 34-56");
      expect(mail).not.toHaveProperty("replyTo");
    },
  );

  describe.each([
    ["honeypot filled", { ...short, [HONEYPOT_FIELD]: "http://spam.example" }],
    ["fill time too short", { ...short, [STARTED_FIELD]: String(NOW - 500) }],
  ])("with %s", (_label, fields) => {
    it.each([false, true])(
      "sends nothing and answers like a success (json: %s) (AC3)",
      async (json) => {
        const { handler, send } = setup();
        const real = await setup().handler(post(short, json));
        const response = await handler(post(fields, json));
        expect(send).not.toHaveBeenCalled();
        expect(response.status).toBe(real.status);
        expect(response.headers.get("location")).toBe(real.headers.get("location"));
        expect(await response.text()).toBe(await real.text());
      },
    );
  });

  it("sends when the fill-time stamp is old enough (AC3)", async () => {
    const { handler, send } = setup();
    await handler(post({ ...short, [STARTED_FIELD]: String(NOW - 60_000) }));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("sends when the fill-time stamp is missing (AC3)", async () => {
    const { handler, send } = setup();
    await handler(post(short));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("answers 413 for a body over the limit without reading it to the end (AC4)", async () => {
    const { handler, send } = setup({ maxBodyBytes: 1024 });
    let pulls = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        controller.enqueue(new Uint8Array(512).fill(97));
        if (pulls > 10_000) controller.close();
      },
    });
    const request = new Request("https://example.test/api/enquiry", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      duplex: "half",
    } as RequestInit);
    const response = await handler(request);
    expect(response.status).toBe(413);
    expect(send).not.toHaveBeenCalled();
    expect(pulls).toBeLessThan(1000);
  });

  it("answers 413 when Content-Length is over the limit (AC4)", async () => {
    const { handler, send } = setup({ maxBodyBytes: 1024 });
    const response = await handler(
      post({ ...short, message: "x".repeat(5000) }, false, { "content-length": "5100" }),
    );
    expect(response.status).toBe(413);
    expect(send).not.toHaveBeenCalled();
  });

  it("answers 429 and sends nothing when the rate limit is exceeded (AC4)", async () => {
    const { handler, send } = setup({ allow: async () => false });
    const response = await handler(post(short));
    expect(response.status).toBe(429);
    expect(send).not.toHaveBeenCalled();
  });

  describe("when the mail sender fails", () => {
    const failing = () => {
      const send = vi.fn(async () => {
        throw new Error("smtp down");
      });
      return { ...setup({ send }), send };
    };

    it("tries once and redirects to the error page with 303 (AC5)", async () => {
      const { handler, send } = failing();
      const response = await handler(post(full));
      expect(send).toHaveBeenCalledTimes(1);
      expect(response.status).toBe(303);
      expect(locationPath(response)).toBe(PAGES.error);
    });

    it("answers a JSON request with 502 (AC5)", async () => {
      const { handler, send } = failing();
      const response = await handler(post(full, true));
      expect(send).toHaveBeenCalledTimes(1);
      expect(response.status).toBe(502);
    });

    it("logs once without any submitted value (AC5)", async () => {
      const { handler, log } = failing();
      await handler(post(full));
      expect(log).toHaveBeenCalledTimes(1);
      const logged = JSON.stringify(log.mock.calls[0]);
      for (const [name, value] of Object.entries(full)) {
        if (name === "kind" || name === "locale") continue;
        expect(logged).not.toContain(value);
      }
    });
  });

  describe("with another occasion and music styles (#170)", () => {
    const options = {
      occasions: ["hochzeit", "konzert"],
      otherOccasion: "sonstiges",
      budgets: ["klein", "gross"],
      lineUps: ["duo", "trio"],
      musicStyles: ["salonmusik", "tanzmusik", "jazz-latin"],
      locales: ["de"],
    };
    const occasionOther = "Vereinsjubiläum";

    it("puts the text of the other occasion in the mail text, never in the subject (#170 AC3)", async () => {
      const { handler, send } = setup({ options });
      await handler(post({ ...full, occasion: "sonstiges", occasionOther }));
      expect(send).toHaveBeenCalledTimes(1);
      const mail = send.mock.calls[0]![0];
      expect(mail.text).toContain(occasionOther);
      expect(mail.subject).toBe(`${MAIL_TEXT.subject.full}: sonstiges`);
    });

    it("leaves that text out of the mail when a listed occasion was sent (#170 AC3)", async () => {
      const { handler, send } = setup({ options });
      await handler(post({ ...full, occasionOther }));
      expect(send).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(send.mock.calls[0]![0])).not.toContain(occasionOther);
    });

    it("puts every chosen music style in the mail text (#170 AC9)", async () => {
      const { handler, send } = setup({ options });
      await handler(
        post([...Object.entries(full), ["musicStyle", "salonmusik"], ["musicStyle", "jazz-latin"]]),
      );
      expect(send).toHaveBeenCalledTimes(1);
      const { text } = send.mock.calls[0]![0];
      expect(text).toContain("salonmusik");
      expect(text).toContain("jazz-latin");
      expect(text).not.toContain("tanzmusik");
    });

    it("answers 400 naming musicStyle when one of the chosen styles is unknown (#170 AC9)", async () => {
      const { handler, send } = setup({ options });
      const response = await handler(
        post(
          [...Object.entries(full), ["musicStyle", "salonmusik"], ["musicStyle", "unbekannt"]],
          true,
        ),
      );
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ invalid: ["musicStyle"] });
      expect(send).not.toHaveBeenCalled();
    });
  });

  it.each(["GET", "PUT", "DELETE"])("answers %s with 405 and Allow: POST (AC6)", async (method) => {
    const { handler, send } = setup();
    const response = await handler(new Request("https://example.test/api/enquiry", { method }));
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
    expect(send).not.toHaveBeenCalled();
  });
});
