"use client";

import { useEffect, useState } from "react";
import { token } from "./api";

/**
 * Tiny stale-while-revalidate cache for GET data, shared across the app through a module-level map. Repeat navigations
 * render cached data at once and revalidate in the background. Each entry is mirrored into sessionStorage so a browser
 * refresh does not start cold, under a prefix scoped to the signed-in account (the `sub` of the JWT in lib/api.ts), so a
 * second account on the same browser never reads the first one's rows. Call `clearQueryCache()` on sign-out.
 */
const cache = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();

/** The account the token belongs to, or "anon". Decoding is for scoping only; the server still checks the token. */
export function userKey(): string {
  try {
    const t = token.get();
    if (!t) return "anon";
    const sub = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub;
    return String(sub ?? "anon");
  } catch {
    return "anon";
  }
}

let owner: string | null = null;
/** Memory is dropped the moment the signed-in account changes without a sign-out in between. */
function scoped(): string {
  const u = userKey();
  if (owner !== null && owner !== u) {
    cache.clear();
    inflight.clear();
  }
  owner = u;
  return `socq:${u}:`;
}
const PREFIX = scoped;

/** Drop every persisted entry (all accounts). */
function sweepStorage(): void {
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith("socq:")) sessionStorage.removeItem(k);
  } catch {
    /* storage unavailable: nothing was written either */
  }
}

/** Sign-out: forget everything, in memory and in sessionStorage. */
export function clearQueryCache(): void {
  cache.clear();
  inflight.clear();
  sweepStorage();
}

/**
 * Mirror one value into sessionStorage under a fully-qualified key. Best-effort by design: if the
 * tab is out of room we evict our own entries once and retry, and if it still won't fit (or
 * storage is blocked entirely) the in-memory cache carries on alone and the only cost is a refetch
 * after a refresh - which is what every read cost before any of this existed.
 */
function persistJSON(fullKey: string, value: unknown): void {
  let body: string;
  try {
    body = JSON.stringify(value);
  } catch {
    return; // not serialisable - nothing to mirror
  }
  try {
    sessionStorage.setItem(fullKey, body);
  } catch {
    sweepStorage();
    try {
      sessionStorage.setItem(fullKey, body);
    } catch {
      /* genuinely too big, or storage disabled */
    }
  }
}

function persist(key: string, value: unknown): void {
  persistJSON(PREFIX() + key, value);
}

function forget(key?: string): void {
  if (!key) return sweepStorage();
  try {
    sessionStorage.removeItem(PREFIX() + key);
  } catch {
    /* storage unavailable */
  }
}

/**
 * Pull the persisted entries back into memory. Call once after sign-in or on app boot, before any authed page mounts.
 * Seeding during a first render would make the client markup disagree with the server.
 */
export function hydrateQueryCache(): void {
  try {
    const p = PREFIX();
    for (const k of Object.keys(sessionStorage)) {
      if (!k.startsWith(p)) continue;
      const raw = sessionStorage.getItem(k);
      if (raw) cache.set(k.slice(p.length), JSON.parse(raw));
    }
  } catch {
    /* storage unavailable or a corrupt entry - fall back to fetching */
  }
}

/** Drop a cache entry (or all) - call after a mutation so the next read refetches. */
export function invalidateQuery(key?: string) {
  if (key) cache.delete(key);
  else cache.clear();
  forget(key);
}

/** Write a value another part of the app just fetched, and tell every mounted reader of that key (the desk does this
 *  after a step is answered, so the progress chip in the top bar moves without a reload). */
export function setQuery<T>(key: string, value: T) {
  cache.set(key, value);
  persist(key, value);
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("socq:set", { detail: key }));
}

/** Carry a cached value to another key so a key bump shows stale data (loader) not a cold skeleton. */
export function carryQuery(from: string, to: string) {
  if (cache.has(from)) {
    cache.set(to, cache.get(from));
    persist(to, cache.get(from));
  }
}

/**
 * Warm a key without rendering it - for data a screen is about to need but isn't showing yet.
 * No-ops when it's already cached or already being fetched, so calling it on hover or on mount
 * costs nothing after the first time.
 */
export function prefetchQuery<T>(key: string, fetcher: () => Promise<T>): void {
  if (cache.has(key) || inflight.has(key)) return;
  const p = fetcher();
  inflight.set(key, p);
  p.then((fresh) => { cache.set(key, fresh); persist(key, fresh); })
    .catch(() => {}) // a prefetch that fails is not an error anyone asked about
    .finally(() => inflight.delete(key));
}

export function useCachedQuery<T>(key: string | null, fetcher: () => Promise<T>) {
  const [data, setData] = useState<T | undefined>(() => (key ? (cache.get(key) as T | undefined) : undefined));
  const [loading, setLoading] = useState<boolean>(() => (key ? !cache.has(key) : false));
  const [error, setError] = useState<unknown>(null);

  // When the key changes (e.g. switching program tabs) reset synchronously during render to the
  // new key's cached value, so we never flash the previous key's data before the effect runs.
  const [prevKey, setPrevKey] = useState(key);
  if (key !== prevKey) {
    setPrevKey(key);
    setData(key ? (cache.get(key) as T | undefined) : undefined);
    setLoading(key ? !cache.has(key) : false);
    setError(null);
  }

  useEffect(() => {
    if (!key) return;
    let cancelled = false;

    const cached = cache.get(key) as T | undefined;
    if (cache.has(key)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- shows the cached or empty state at once when the key changes
      setData(cached);
      setLoading(false); // show stale data immediately
    } else {
      setLoading(true);
    }

    // Dedupe concurrent requests for the same key across components.
    let p = inflight.get(key) as Promise<T> | undefined;
    if (!p) {
      p = fetcher();
      inflight.set(key, p);
      p.finally(() => inflight.delete(key)).catch(() => {}); // the reader below reports the error; this copy of it must not go uncaught
    }
    p.then((fresh) => {
      if (cancelled) return;
      cache.set(key, fresh);
      persist(key, fresh);
      setData(fresh);
      setError(null);
    })
      .catch((e) => { if (!cancelled) setError(e); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!key) return;
    const on = (e: Event) => { if ((e as CustomEvent).detail === key) setData(cache.get(key) as T | undefined); };
    window.addEventListener("socq:set", on);
    return () => window.removeEventListener("socq:set", on);
  }, [key]);

  /** Update the cache + local value optimistically (e.g. after a submit). */
  const mutate = (next: T) => {
    if (key) { cache.set(key, next); persist(key, next); }
    setData(next);
  };

  return { data, loading: loading && data === undefined, revalidating: loading, error, mutate };
}

// ponytail: SOC has no test runner, so this is a runnable check instead: call it from the console or a scratch script.
export function demo(): void {
  clearQueryCache();
  persistJSON(`${PREFIX()}k`, 1);
  hydrateQueryCache();
  console.assert(cache.get("k") === 1, "persisted entry should hydrate");
  clearQueryCache();
  console.assert(!cache.has("k") && !sessionStorage.getItem(`${PREFIX()}k`), "sign-out should empty both stores");
}
