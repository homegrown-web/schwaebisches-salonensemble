/**
 * Site Worker. Cloudflare runs it first for the paths in
 * `assets.run_worker_first` (wrangler.jsonc); existing assets are served
 * without it, and unknown paths get `404.html` with status 404 from
 * `assets.not_found_handling`. `/api/enquiry` takes both enquiry forms (#54);
 * every other `/api/*` path stays reserved and answers 501. This site has no
 * CMS and so no `/oauth/*` route (ADR 0008).
 */
import { createEnquiryHandler } from "../src/enquiry/handler";
import { enquiryMailText, enquiryPages } from "./enquiry-config";
import { enquiryOptions } from "./enquiry-options";

/** Worker secrets, set per environment outside the repo (no address in git). */
interface Secrets {
  /** Recipient: an address verified in the account's Email Routing. */
  readonly ENQUIRY_TO?: string;
  /** Sender on the site's domain. */
  readonly ENQUIRY_FROM?: string;
}

/** Path prefixes the Worker owns. Keep in sync with `run_worker_first`. */
const WORKER_PREFIXES = ["/api/"] as const;
const ENQUIRY_PATH = "/api/enquiry";

function isWorkerRoute(pathname: string): boolean {
  return WORKER_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function enquiryHandler(env: Env & Secrets): (request: Request) => Promise<Response> {
  return createEnquiryHandler({
    options: enquiryOptions,
    send: async (mail) => {
      await env.MAIL.send(mail);
    },
    to: env.ENQUIRY_TO ?? "",
    from: env.ENQUIRY_FROM ?? "",
    subjectPrefix: env.SUBJECT_PREFIX,
    now: Date.now,
    allow: async (key) => (await env.ENQUIRY_RATE_LIMIT.limit({ key })).success,
    log: (event, detail) => console.error(event, detail),
    pages: enquiryPages,
    mailText: enquiryMailText,
  });
}

export default {
  fetch(request: Request, env: Env & Secrets): Response | Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === ENQUIRY_PATH) return enquiryHandler(env)(request);
    if (isWorkerRoute(pathname)) {
      // Reserved route without behaviour, no visitor text.
      return new Response(null, { status: 501 });
    }
    // Anything else is left to the assets binding, which applies the same
    // not-found handling (404.html, status 404).
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env & Secrets>;
