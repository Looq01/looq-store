/** Tiny stale-while-revalidate cache. No deps. `invalidate(prefix)` marks entries stale and refetches mounted hooks. */
import { useCallback, useEffect, useReducer, useRef } from "react";

const cache = new Map(); // key -> { data, error, ts, inflight }
const watchers = new Set(); // (event, prefix) => void
const invalidationListeners = new Set(); // (prefix) => void

const entry = (key) => cache.get(key) || { data: undefined, error: undefined, ts: 0, inflight: null };

export function invalidate(prefix = "") {
  for (const [k, e] of cache) if (k.startsWith(prefix)) cache.set(k, { ...e, ts: 0 });
  watchers.forEach((w) => w("invalidate", prefix));
  invalidationListeners.forEach((l) => l(prefix));
}

/** For code that manages its own fetching (e.g. paginated lists). Returns an unsubscribe fn. */
export function onInvalidate(fn) {
  invalidationListeners.add(fn);
  return () => invalidationListeners.delete(fn);
}

export function setCache(key, data) {
  cache.set(key, { ...entry(key), data, error: undefined, ts: Date.now() });
  watchers.forEach((w) => w("set", key));
}

export function readCache(key) {
  return cache.get(key)?.data;
}

export function useSWR(key, fetcher, { ttl = 30000, enabled = true } = {}) {
  const [, force] = useReducer((n) => n + 1, 0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const run = useCallback(async () => {
    if (!key) return;
    const cur = entry(key);
    if (cur.inflight) return cur.inflight;
    const p = fetcherRef.current()
      .then((data) => cache.set(key, { data, error: undefined, ts: Date.now(), inflight: null }))
      .catch((error) => cache.set(key, { ...entry(key), error, inflight: null }))
      .finally(() => watchers.forEach((w) => w("set", key)));
    cache.set(key, { ...cur, inflight: p });
    watchers.forEach((w) => w("set", key));
    return p;
  }, [key]);

  useEffect(() => {
    if (!key || !enabled) return undefined;
    const w = (event, k) => {
      if (event === "invalidate") {
        if (key.startsWith(k)) run();
      } else if (k === key) force();
    };
    watchers.add(w);
    const cur = entry(key);
    if (!cur.inflight && (Date.now() - cur.ts > ttl || cur.error)) run();
    return () => watchers.delete(w);
  }, [key, enabled, ttl, run]);

  const cur = key ? entry(key) : entry("");
  return {
    data: cur.data,
    error: cur.error,
    loading: enabled && !!key && cur.data === undefined && !cur.error,
    validating: !!cur.inflight,
    refetch: run,
  };
}

/** Warm the cache for `key` (hover/focus prefetch). No-op when fresh data or a request already exists. */
export function prefetch(key, fetcher, ttl = 30000) {
  const cur = entry(key);
  if (cur.inflight || (cur.data !== undefined && Date.now() - cur.ts < ttl)) return cur.inflight;
  const p = fetcher()
    .then((data) => cache.set(key, { data, error: undefined, ts: Date.now(), inflight: null }))
    .catch((error) => cache.set(key, { ...entry(key), error, inflight: null }))
    .finally(() => watchers.forEach((w) => w("set", key)));
  cache.set(key, { ...cur, inflight: p });
  return p;
}
