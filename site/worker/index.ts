/**
 * Site Worker. Cloudflare runs it only for the paths in
 * `assets.run_worker_first` (wrangler.jsonc); everything else is served from
 * static assets. The routes below are reserved for the enquiry form and the
 * CMS login and have no logic yet.
 */

/** Path prefixes the Worker owns. Keep in sync with `run_worker_first`. */
const WORKER_PREFIXES = ["/api/", "/oauth/"] as const;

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
    // Not reached while run_worker_first is limited to the prefixes above;
    // kept so a wider routing config never breaks the static site.
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
