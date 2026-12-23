/**
 * Browser errors to Sentry, without the SDK: one POST of a Sentry envelope per error (instrumentation-client.ts for
 * uncaught errors and rejections, app/global-error.tsx for a page that failed to render). NEXT_PUBLIC_SENTRY_DSN unset
 * = off. The backend reports its own errors (its API reports separately); the same DSN may be used for both.
 *
 * What leaves the browser: the error's name, message and stack with email addresses removed, the page's path and hash
 * (the task and step), and the environment. No cookies, no token, no query string, no user.
 *
 * ponytail: no source maps, so a production stack names minified files; no breadcrumbs. @sentry/nextjs if either is missed.
 */
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const NOISE = /ResizeObserver loop|^Script error\.?$/;
const MAX_PER_PAGE = 5; // a render loop must not flood the project's monthly allowance

export const scrub = (s: string) => s.replace(EMAIL, "[email]");

/** The envelope endpoint for a DSN ("https://KEY@HOST/PROJECT"), or null when it is not one. */
export function envelopeUrl(dsn: string | undefined): string | null {
  try {
    const u = new URL(dsn ?? "");
    const project = u.pathname.replace(/^\/+|\/+$/g, "");
    if (!u.username || !/^\d+$/.test(project)) return null;
    return `${u.protocol}//${u.host}/api/${project}/envelope/?sentry_key=${u.username}&sentry_version=7`;
  } catch {
    return null;
  }
}

/** The envelope's three lines: header, item header, event. */
export function envelope(err: unknown, where: string, page: string, environment: string, id: string, now = Date.now()): string {
  const e = err instanceof Error ? err : new Error(typeof err === "string" ? err : JSON.stringify(err) ?? "Unknown error");
  const event = {
    event_id: id,
    timestamp: now / 1000,
    platform: "javascript",
    level: "error",
    environment,
    tags: { where },
    request: { url: page },
    exception: { values: [{ type: e.name || "Error", value: scrub(e.message).slice(0, 1000) }] },
    extra: { stack: scrub(e.stack ?? "").slice(0, 6000) },
  };
  return [JSON.stringify({ event_id: id, sent_at: new Date(now).toISOString() }), JSON.stringify({ type: "event" }), JSON.stringify(event)].join("\n");
}

let sent = 0;
export function reportError(err: unknown, where: string): void {
  try {
    const url = envelopeUrl(process.env.NEXT_PUBLIC_SENTRY_DSN);
    const message = err instanceof Error ? err.message : String(err);
    if (!url || sent >= MAX_PER_PAGE || NOISE.test(message)) return;
    sent++;
    const page = `${location.origin}${location.pathname}${location.hash}`;
    const environment = process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NEXT_PUBLIC_APP_ENV ?? "development";
    // No Content-Type header: a plain-text POST needs no CORS preflight. keepalive: sent even as the page unloads.
    void fetch(url, { method: "POST", body: envelope(err, where, page, environment, crypto.randomUUID().replace(/-/g, "")), keepalive: true }).catch(() => {});
  } catch {
    /* reporting must never be the error */
  }
}
