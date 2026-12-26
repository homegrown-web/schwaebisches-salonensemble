import { describe, expect, it, vi } from "vitest";
import worker from "./index";

function makeEnv(success: boolean) {
  const send = vi.fn(async (_message: unknown) => {});
  const limit = vi.fn(async (_options: { key: string }) => ({ success }));
  const env = {
    ASSETS: { fetch: vi.fn(async () => new Response("asset")) },
    MAIL: { send },
    ENQUIRY_RATE_LIMIT: { limit },
    ENQUIRY_TO: "owner@example.test",
    ENQUIRY_FROM: "site@example.test",
    SUBJECT_PREFIX: "",
  } as unknown as Env;
  return { env, send, limit };
}

const IP = "203.0.113.42";

function validPost() {
  return new Request("https://example.test/api/enquiry", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "cf-connecting-ip": IP },
    body: new URLSearchParams({
      locale: "de",
      occasion: "hochzeit",
      date: "Herbst 2027",
      place: "Tübingen",
      name: "Quirin Quark",
      contact: "besucher@example.org",
    }).toString(),
  });
}

describe("worker enquiry rate limit", () => {
  it("keys the limiter by the client IP (AC4)", async () => {
    const { env, limit } = makeEnv(true);
    await worker.fetch(validPost(), env);
    expect(limit).toHaveBeenCalledWith({ key: IP });
  });

  it("answers 429 and sends nothing when the limiter refuses (AC4)", async () => {
    const { env, send } = makeEnv(false);
    const response = await worker.fetch(validPost(), env);
    expect(response.status).toBe(429);
    expect(send).not.toHaveBeenCalled();
  });

  it("sends the mail when the limiter allows (AC4)", async () => {
    const { env, send } = makeEnv(true);
    await worker.fetch(validPost(), env);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
