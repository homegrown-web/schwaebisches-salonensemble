import { describe, expect, it, vi } from "vitest";
import worker from "./index";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

function makeEnv(response = new Response("asset")) {
  const fetchAsset = vi.fn(async (_request: Request) => response);
  return { env: { ASSETS: { fetch: fetchAsset } } as unknown as Env, fetchAsset };
}

async function call(path: string, method = "GET") {
  const { env, fetchAsset } = makeEnv();
  const response = await worker.fetch(new Request(`https://example.test${path}`, { method }), env);
  return { response, fetchAsset };
}

describe("worker fetch", () => {
  describe.each(["/api/", "/api/contact", "/api/a/b", "/oauth/", "/oauth/callback"])(
    "%s",
    (path) => {
      it.each(METHODS)("answers %s with 501 and an empty body", async (method) => {
        const { response, fetchAsset } = await call(path, method);
        expect(response.status).toBe(501);
        expect(await response.text()).toBe("");
        expect(fetchAsset).not.toHaveBeenCalled();
      });
    },
  );

  it.each(["/", "/index.html", "/_astro/app.js", "/apix", "/oauthx/y", "/en/api/x"])(
    "delegates %s to the assets binding",
    async (path) => {
      const { response, fetchAsset } = await call(path);
      expect(fetchAsset).toHaveBeenCalledTimes(1);
      expect(new URL(fetchAsset.mock.calls[0]![0].url).pathname).toBe(path);
      expect(await response.text()).toBe("asset");
    },
  );

  it("returns a 404 from the assets binding unchanged", async () => {
    const status = 404;
    const { env } = makeEnv(new Response("nothing here", { status }));
    const response = await worker.fetch(new Request("https://example.test/old-wp/page"), env);
    expect(response.status).toBe(status);
    expect(await response.text()).toBe("nothing here");
  });
});
