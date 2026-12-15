import { describe, expect, it, vi } from "vitest";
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
  email: "besucher@example.org",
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
