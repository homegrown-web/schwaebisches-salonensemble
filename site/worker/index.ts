/**
 * Site Worker. Cloudflare runs it first for the paths in
 * `assets.run_worker_first` (wrangler.jsonc) and as a fallback for paths
 * without a matching asset; existing assets are served without it. The
 * routes below are reserved for the enquiry form and the CMS login and have
 * no logic yet.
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
    // Paths without a matching asset (e.g. old WordPress URLs) also reach the
    // Worker; the assets binding answers them with its 404.
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
