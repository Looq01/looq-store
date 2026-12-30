import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { onInvalidate } from "../lib/swr";
import { queryKey } from "../lib/filters";

export const PAGE_SIZE = 24;

/** In-memory page cache keyed by query: back navigation re-renders instantly with every page already fetched. */
const cache = new Map();
const MAX_ENTRIES = 24;
const TTL = 5 * 60 * 1000;
const readEntry = (k) => {
  const e = cache.get(k);
  if (!e) return null;
  if (Date.now() - e.ts > TTL) { cache.delete(k); return null; }
  return e;
};
const writeEntry = (k, v) => {
  cache.delete(k);
  cache.set(k, { ...v, ts: Date.now() });
  while (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
};
const clearCache = () => cache.clear();

const fresh = (key, facets) => ({ key, items: [], total: 0, nextCursor: null, facets, status: "loading", loadingMore: false, moreError: null, error: null });
const fromCache = (key, e) => (e ? { key, items: e.items, total: e.total, nextCursor: e.nextCursor, facets: e.facets, status: "ready", loadingMore: false, moreError: null, error: null } : null);

const startAt = (page) => (page > 1 ? page : undefined);
/** First request for a listing (also used to prefetch on hover). `page` is where the list starts: ?page=N in the URL. */
export const firstPageRequest = (query, limit = PAGE_SIZE, signal, page = 1) => api.products({ ...query, limit, page: startAt(page), facets: 1 }, signal ? { signal } : undefined);
export const listingCacheKey = (query, limit = PAGE_SIZE, page = 1) => queryKey({ ...query, limit, page: startAt(page) });
export function warmListing(query, limit = PAGE_SIZE) {
  const key = listingCacheKey(query, limit);
  if (cache.has(key)) return;
  firstPageRequest(query, limit)
    .then((r) => { if (!cache.has(key)) writeEntry(key, { items: r.items || [], total: r.total ?? 0, nextCursor: r.nextCursor ?? null, facets: r.facets }); })
    .catch(() => {});
}

/**
 * Cursor-paginated product list for infinite scroll. `query` = plain api.products params (no cursor/limit/facets).
 * Keeps every fetched page in memory (the grid windows what it renders). `targetCount` re-fetches pages until that many items exist
 * (scroll restoration after a reload). `page` > 1 starts the list at that page; the cursor carries on from there.
 */
export default function useInfiniteProducts(query, { limit = PAGE_SIZE, targetCount = 0, page = 1 } = {}) {
  const key = listingCacheKey(query, limit, page);
  const queryRef = useRef(query);
  queryRef.current = query;

  const [s, setS] = useState(() => fromCache(key, readEntry(key)) || fresh(key));
  const cur = s.key === key ? s : fromCache(key, readEntry(key)) || fresh(key, s.facets);
  const stateRef = useRef(cur);
  stateRef.current = cur;
  const ctrl = useRef(null);
  const moreInflight = useRef(false);

  const persist = (next) => {
    if (next.status === "ready") writeEntry(next.key, { items: next.items, total: next.total, nextCursor: next.nextCursor, facets: next.facets });
  };

  const loadFirst = useCallback(() => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    moreInflight.current = false;
    setS((p) => (p.key === key ? { ...p, status: "loading", error: null } : fresh(key, p.facets)));
    firstPageRequest(queryRef.current, limit, c.signal, page).then((r) => {
      if (c.signal.aborted) return;
      const next = { key, items: r.items || [], total: r.total ?? 0, nextCursor: r.nextCursor ?? null, facets: r.facets, status: "ready", loadingMore: false, moreError: null, error: null };
      persist(next);
      setS(next);
    }).catch((error) => {
      if (c.signal.aborted) return;
      setS((p) => ({ ...(p.key === key ? p : fresh(key, p.facets)), status: "error", error }));
    });
    // abort is advisory: late responses are ignored through the key check below
    return () => c.abort();
  }, [key, limit]);

  useEffect(() => {
    if (s.key === key && s.status === "ready") return undefined; // already hydrated from cache
    const c = readEntry(key);
    if (c) { setS(fromCache(key, c)); return undefined; }
    return loadFirst();
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = useCallback(() => {
    const st = stateRef.current;
    if (st.status !== "ready" || !st.nextCursor || moreInflight.current) return;
    moreInflight.current = true;
    const cursor = st.nextCursor;
    setS((p) => (p.key === key ? { ...p, loadingMore: true, moreError: null } : p));
    api.products({ ...queryRef.current, limit, cursor }).then((r) => {
      moreInflight.current = false;
      setS((p) => {
        if (p.key !== key) return p;
        const seen = new Set(p.items.map((x) => x.id));
        const next = { ...p, items: [...p.items, ...(r.items || []).filter((x) => !seen.has(x.id))], total: r.total ?? p.total, nextCursor: r.nextCursor ?? null, loadingMore: false };
        persist(next);
        return next;
      });
    }).catch((moreError) => {
      moreInflight.current = false;
      setS((p) => (p.key === key ? { ...p, loadingMore: false, moreError } : p));
    });
  }, [key, limit]);

  // scroll restoration after a hard reload: fetch pages until we have enough items again
  useEffect(() => {
    if (targetCount > 0 && cur.status === "ready" && !cur.loadingMore && !cur.moreError && cur.nextCursor && cur.items.length < Math.min(targetCount, 720)) loadMore();
  }, [targetCount, cur.status, cur.loadingMore, cur.moreError, cur.nextCursor, cur.items.length, loadMore]);

  // live catalogue changes: refresh the first page quietly unless the shopper has scrolled further
  useEffect(() => onInvalidate((prefix) => {
    if (!"products".startsWith(prefix) && !prefix.startsWith("products")) return;
    clearCache();
    const st = stateRef.current;
    if (st.status !== "ready" || st.items.length > limit * 2) return;
    firstPageRequest(queryRef.current, limit, undefined, page).then((r) => {
      setS((p) => (p.key === key && p.items.length <= limit * 2 ? { ...p, items: r.items || [], total: r.total ?? 0, nextCursor: r.nextCursor ?? null, facets: r.facets || p.facets } : p));
    }).catch(() => {});
  }), [key, limit]);

  useEffect(() => () => ctrl.current?.abort(), []);

  return {
    items: cur.items,
    total: cur.total,
    facets: cur.facets,
    nextCursor: cur.nextCursor,
    loading: cur.status === "loading",
    error: cur.status === "error" ? cur.error : null,
    loadingMore: cur.loadingMore,
    moreError: cur.moreError,
    hasMore: !!cur.nextCursor,
    loadMore,
    reload: loadFirst,
  };
}
