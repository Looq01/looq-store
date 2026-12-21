import { api } from "../lib/api";
import { prefetch, useSWR } from "../lib/swr";

/** Top levels of the category tree (mega-menu, footer, home tiles). Cached for 5 min; refreshed by live events ("categories" prefix). */
export function useCategoryTree(depth = 2) {
  const { data, error, loading, refetch } = useSWR(`categories:tree:${depth}`, () => api.categoryTree(depth), { ttl: 300000 });
  return { items: data?.items || [], loading, error, refetch };
}

/** Children of one category (lazy: only fetched when `enabled`). `handle` empty = top level. */
export function useCategoryChildren(handle, enabled = true) {
  const { data, error, loading, refetch } = useSWR(enabled ? `categories:children:${handle || "root"}` : null, () => api.categories(handle || undefined, 1), { ttl: 300000, enabled });
  return { items: data?.items || [], loading: enabled && loading, error, refetch };
}

export const prefetchChildren = (handle) => prefetch(`categories:children:${handle || "root"}`, () => api.categories(handle || undefined, 1), 300000);

/** Category detail: { category, breadcrumb, children }. */
export function useCategoryInfo(handle) {
  const { data, error, loading, refetch } = useSWR(handle ? `categories:info:${handle}` : null, () => api.category(handle), { ttl: 300000, enabled: !!handle });
  return { info: data || null, error, loading: !!handle && loading, refetch };
}
