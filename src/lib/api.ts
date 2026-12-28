/**
 * The one way the web app talks to the SOC Mentor API (docs/API.md). Every object key in a reply is converted
 * snake_case → camelCase, so the types in lib/soc.ts and lib/auth.tsx are camelCase. Request bodies are sent as written.
 *
 * The session is a bearer token and nothing else: the backend sets no cookie and has no refresh endpoint. A 401 on a
 * request that carried the stored token means the sign-in has ended: the token is dropped and the learner is sent to
 * /signin with the page they were on as `?next=`.
 */
import { TOKEN_KEY } from "./legal";

const BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8100").replace(/\/$/, "");

const store = (kind: "localStorage" | "sessionStorage"): Storage | null => {
  try {
    return typeof window === "undefined" ? null : window[kind];
  } catch {
    return null; // storage blocked by the browser
  }
};

/**
 * Where the token lives follows "Remember me": ticked → localStorage (survives closing the browser), not ticked →
 * sessionStorage (gone when the tab closes). Read from storage every time, so a password change in one tab is picked
 * up by the others.
 */
export const token = {
  get: (): string | null => store("sessionStorage")?.getItem(TOKEN_KEY) ?? store("localStorage")?.getItem(TOKEN_KEY) ?? null,
  /** `remember` omitted keeps the token where it already is (localStorage when it is nowhere yet). */
  set: (t: string, remember?: boolean) => {
    const session = store("sessionStorage");
    const local = store("localStorage");
    const toLocal = remember ?? session?.getItem(TOKEN_KEY) == null;
    (toLocal ? local : session)?.setItem(TOKEN_KEY, t);
    (toLocal ? session : local)?.removeItem(TOKEN_KEY);
  },
  clear: () => {
    store("localStorage")?.removeItem(TOKEN_KEY);
    store("sessionStorage")?.removeItem(TOKEN_KEY);
  },
};

/** An error the API answered with. `message` is the server's own sentence (`detail`), fit to show a person. */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** A return path is honoured only when it is a relative path on this site: `/app/...`, never `//host` or a full URL. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || next[0] !== "/" || next[1] === "/" || [...next].some((c) => c === "\\" || c < " ")) return null;
  try {
    return new URL(next, "http://x").origin === "http://x" ? next : null;
  } catch {
    return null;
  }
}

/** The sign-in address that comes back to `next` afterwards. */
export const signInPath = (next?: string | null) => {
  const n = safeNext(next);
  return n && n !== "/app" ? `/signin?next=${encodeURIComponent(n)}` : "/signin";
};

let sessionEnded: (() => void) | null = null;
/** The auth provider registers what else to forget (the cached user and query data) when a 401 ends the session. */
export const onSessionEnded = (fn: (() => void) | null) => { sessionEnded = fn; };

function camel(v: unknown, keep?: string): unknown {
  if (Array.isArray(v)) return v.map((x) => camel(x, keep));
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), k === keep ? x : camel(x, keep)]));
  }
  return v;
}

/** `token: null` sends no token (sign-in, sign-up, reset: a stale one must not turn a wrong password into a sign-out).
 *  `token: "<t>"` sends that one. Omitted sends the stored one.
 *  `keep: "alert"` leaves whatever sits under that key as the server sent it: a Wazuh alert's own field names
 *  (`full_log`, `nist_800_53`) are evidence, not ours to rename. */
export interface CallOptions { token?: string | null; keep?: string }

async function call<T>(method: string, path: string, body?: unknown, opts: CallOptions = {}): Promise<T> {
  const t = opts.token === undefined ? token.get() : opts.token;
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Could not reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  // Only when the token that failed is still the stored one: a request sent before a password change or a sign-out
  // must not end the session that replaced it.
  if (res.status === 401 && t && token.get() === t) {
    token.clear();
    sessionEnded?.();
    const here = window.location.pathname;
    if (!/^\/(signin|signup|forgot-password)(\/|$)/.test(here)) window.location.assign(signInPath(here + window.location.search + window.location.hash));
  }
  if (!res.ok) throw new ApiError(res.status, typeof data?.detail === "string" ? data.detail : "Something went wrong. Try again.");
  return camel(data, opts.keep) as T;
}

/** Reads on their way: a page and its top bar asking for the same thing at the same moment share one request. A write
 *  empties it, so what is read after a write is never an answer from before it. */
const reads = new Map<string, Promise<unknown>>();

export const api = {
  get: <T>(path: string, opts?: CallOptions): Promise<T> => {
    const key = `${opts?.token === undefined ? token.get() : opts.token} ${opts?.keep ?? ""} ${path}`;
    const busy = reads.get(key);
    if (busy) return busy as Promise<T>;
    const p = call<T>("GET", path, undefined, opts).finally(() => { if (reads.get(key) === p) reads.delete(key); });
    reads.set(key, p);
    return p;
  },
  post: <T>(path: string, body?: unknown, opts?: CallOptions): Promise<T> => {
    reads.clear();
    return call<T>("POST", path, body ?? {}, opts).finally(() => reads.clear());
  },
};

// ponytail: SOC has no test runner, so this is a runnable check instead (as lib/use-query.ts): call it from the console.
export function demo(): void {
  for (const ok of ["/app", "/app/desk/V0-C01?x=1", "/app/settings#data"]) console.assert(safeNext(ok) === ok, `${ok} should be honoured`);
  for (const bad of [null, "", "app", "//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)", "/app\\x", "/a\nb"]) {
    console.assert(safeNext(bad) === null, `${String(bad)} should be refused`);
  }
  console.assert(signInPath("/app/cv") === "/signin?next=%2Fapp%2Fcv" && signInPath("//evil.example") === "/signin", "signInPath");
}
