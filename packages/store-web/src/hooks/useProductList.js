import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { onInvalidate } from "../lib/swr";

export const PAGE_SIZE = 24;

/**
 * Paginated product listing ("Load more"). `params` must be a plain object of filters (no page/limit).
 * Refetches quietly (all loaded pages) when the server announces product/stock changes.
 */
export default function useProductList(params, { limit = PAGE_SIZE } = {}) {
  const key = JSON.stringify(params);
  const [state, setState] = useState({ items: [], total: 0, page: 0, categories: [], loading: true, loadingMore: false, error: null });
  const reqId = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  const loadFirst = useCallback(async () => {
    const id = ++reqId.current;
    setState((s) => ({ ...s, loading: true, error: null, items: [], page: 0 }));
    try {
      const r = await api.products({ ...JSON.parse(key), page: 1, limit });
      if (id !== reqId.current) return;
      setState({ items: r.items, total: r.total, page: r.page || 1, categories: r.categories || [], loading: false, loadingMore: false, error: null });
    } catch (error) {
      if (id !== reqId.current) return;
      setState((s) => ({ ...s, loading: false, error }));
    }
  }, [key, limit]);

  useEffect(() => {
    loadFirst();
    return () => { reqId.current++; };
  }, [loadFirst]);

  // quiet refresh of everything already loaded
  useEffect(() => onInvalidate((prefix) => {
    if (!"products".startsWith(prefix) && !prefix.startsWith("products")) return;
    const s = stateRef.current;
    if (s.loading || s.page < 1) return;
    const id = ++reqId.current;
    const pages = Array.from({ length: s.page }, (_, i) => i + 1);
    Promise.all(pages.map((p) => api.products({ ...JSON.parse(key), page: p, limit })))
      .then((rs) => {
        if (id !== reqId.current) return;
        setState((cur) => ({ ...cur, items: rs.flatMap((r) => r.items), total: rs[0].total, categories: rs[0].categories || cur.categories }));
      })
      .catch(() => {});
  }), [key, limit]);

  const loadMore = useCallback(async () => {
    const s = stateRef.current;
    if (s.loadingMore || s.loading || s.items.length >= s.total) return;
    const id = reqId.current;
    setState((c) => ({ ...c, loadingMore: true }));
    try {
      const r = await api.products({ ...JSON.parse(key), page: s.page + 1, limit });
      if (id !== reqId.current) return;
      setState((c) => {
        const seen = new Set(c.items.map((p) => p.id));
        return { ...c, items: [...c.items, ...r.items.filter((p) => !seen.has(p.id))], page: r.page || c.page + 1, total: r.total, loadingMore: false };
      });
    } catch (error) {
      if (id !== reqId.current) return;
      setState((c) => ({ ...c, loadingMore: false, error }));
    }
  }, [key, limit]);

  return { ...state, hasMore: state.items.length < state.total, loadMore, reload: loadFirst };
}
