/**
 * Site Worker. Cloudflare runs it first for the paths in
 * `assets.run_worker_first` (wrangler.jsonc); existing assets are served
 * without it, and unknown paths get `404.html` with status 404 from
 * `assets.not_found_handling`. The route below is reserved for the enquiry
 * form and has no logic yet. This site has no CMS and so no `/oauth/*` route
 * (ADR 0008).
 */

/** Path prefixes the Worker owns. Keep in sync with `run_worker_first`. */
const WORKER_PREFIXES = ["/api/"] as const;

function isWorkerRoute(pathname: string): boolean {
  return WORKER_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export default {
  fetch(request: Request, env: Env): Response | Promise<Response> {
    const { pathname } = new URL(request.url);
    if (isWorkerRoute(pathname)) {
      // Worker stub: reserved route without behaviour, no visitor text.
      return new Response(null, { status: 501 });
    }
    // Anything else is left to the assets binding, which applies the same
    // not-found handling (404.html, status 404).
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
