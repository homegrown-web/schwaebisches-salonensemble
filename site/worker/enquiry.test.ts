import { describe, expect, it, vi } from "vitest";
import { enquiryMailText } from "./enquiry-config";
import { enquiryOptions } from "./enquiry-options";
import worker from "./index";

// Unknown bindings (the rate limiter's name belongs to the implementation)
// answer like a limiter that allows everything.
function makeEnv() {
  const send = vi.fn(async (_message: unknown) => {});
  const base: Record<string, unknown> = {
    ASSETS: { fetch: vi.fn(async () => new Response("asset")) },
    MAIL: { send },
    ENQUIRY_TO: "owner@example.test",
    ENQUIRY_FROM: "site@example.test",
    SUBJECT_PREFIX: "[DEV] ",
  };
  const env = new Proxy(base, {
    get: (target, key: string) =>
      key in target ? target[key] : { limit: async () => ({ success: true }) },
  }) as unknown as Env;
  return { env, send };
}

const form = new URLSearchParams({
  kind: "short",
  locale: "de",
  occasion: "hochzeit",
  date: "Herbst 2027",
  place: "Tübingen",
  contact: "besucher@example.org",
});

describe("worker enquiry route", () => {
  it("sends through env.MAIL to ENQUIRY_TO with the subject prefix (AC1, AC6)", async () => {
    const { env, send } = makeEnv();
    const response = await worker.fetch(
      new Request("https://example.test/api/enquiry", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: form.toString(),
      }),
      env,
    );
    expect(response.status).toBe(303);
    expect(send).toHaveBeenCalledTimes(1);
    const message = send.mock.calls[0]![0] as { to: string; subject: string };
    expect(message.to).toBe("owner@example.test");
    expect(message.subject.startsWith("[DEV]")).toBe(true);
  });

  it("mails a phone number under the site's label, without a reply address (#190 AC4)", async () => {
    const { response, send } = await postFull([["occasion", "hochzeit"]], {
      contact: "0711 123456",
    });
    expect(response.status).toBe(200);
    const message = send.mock.calls[0]![0] as { text: string; replyTo?: unknown };
    const label = enquiryMailText.fields["contact"];
    expect(label).toBeTruthy();
    const lines = message.text.split("\n");
    expect(lines.some((l) => l.includes(label!) && l.includes("0711 123456"))).toBe(true);
    expect(message.replyTo).toBeUndefined();
  });

  it("answers a past date with 400 (#190 AC2)", async () => {
    const { response, send } = await postFull([["occasion", "hochzeit"]], { date: "01.01.2020" });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ invalid: ["date"] });
    expect(send).not.toHaveBeenCalled();
  });

  /** Posts a full enquiry with these extra fields, as the form's script does. */
  async function postFull(
    extra: [string, string][],
    { date = "Herbst 2027", contact = "besucher@example.org" } = {},
  ) {
    const { env, send } = makeEnv();
    const body = new URLSearchParams([
      ["kind", "full"],
      ["locale", "de"],
      ["date", date],
      ["place", "Tübingen"],
      ["name", "Quirin Quark"],
      ["contact", contact],
      ...extra,
    ]);
    const response = await worker.fetch(
      new Request("https://example.test/api/enquiry", {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          accept: "application/json",
        },
        body: body.toString(),
      }),
      env,
    );
    return { response, send };
  }

  it("mails the other occasion with its text and all music styles of the site (#170 AC1, AC3, AC9)", async () => {
    const styles = enquiryOptions.musicStyles;
    expect(styles.length).toBeGreaterThan(1);
    const { response, send } = await postFull([
      ["occasion", enquiryOptions.otherOccasion],
      ["occasionOther", "Vereinsjubiläum"],
      ...styles.map((style): [string, string] => ["musicStyle", style]),
    ]);
    expect(response.status).toBe(200);
    const { text } = send.mock.calls[0]![0] as { text: string };
    for (const value of ["Vereinsjubiläum", ...styles]) expect(text).toContain(value);
  });

  it("accepts six line-ups, trio and quartett apart, and no longer the joint value (#170 AC8)", async () => {
    const { lineUps } = enquiryOptions;
    expect(lineUps).toHaveLength(6);
    expect(lineUps).toEqual(
      expect.arrayContaining(["duo", "trio", "quartett", "quintett", "sextett"]),
    );
    for (const lineUp of lineUps) {
      const { response } = await postFull([
        ["occasion", "hochzeit"],
        ["lineUp", lineUp],
      ]);
      expect(response.status, lineUp).toBe(200);
    }
    const { response, send } = await postFull([
      ["occasion", "hochzeit"],
      ["lineUp", "trio-quartett"],
    ]);
    expect(response.status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it.each(["/api/", "/api/contact", "/api/enquiry/x"])("keeps %s at 501 (AC1)", async (path) => {
    const { env, send } = makeEnv();
    const response = await worker.fetch(
      new Request(`https://example.test${path}`, { method: "POST" }),
      env,
    );
    expect(response.status).toBe(501);
    expect(send).not.toHaveBeenCalled();
  });
});
