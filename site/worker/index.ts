/**
 * Site Worker. Runs only for the paths listed in `assets.run_worker_first`
 * (wrangler.jsonc); everything else is served from static assets.
 */
export default {
  fetch(_request: Request, _env: Env): Response {
    // Stub: replaced in the implementation step of issue #3.
    return new Response(null, { status: 500 });
  },
} satisfies ExportedHandler<Env>;
