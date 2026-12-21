import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useSWR } from "../lib/swr";
import MiniProductCard from "./MiniProductCard";
import { CardSkeleton } from "./Skeletons";

/**
 * Products that pair with `product`: the merchant's `relatedHandles` (resolved with GET /api/products?ids=…),
 * otherwise the server's related products. Shared by the product page (rail) and its de-duplication of "Similar products".
 */
export function useGoesWith(product) {
  const handles = (product.relatedHandles || []).filter(Boolean).slice(0, 12);
  const key = handles.length ? `products:pair:${product.id}:${handles.join(",")}` : `products:pair-fallback:${product.id}`;
  const { data, loading } = useSWR(key, async () => {
    if (handles.length) {
      const r = await api.products({ ids: handles.join(","), limit: 12 });
      return { items: r.items || [], merchant: true };
    }
    try { return { items: (await api.related(product.id, 8))?.items || [], merchant: false }; } catch { return { items: [], merchant: false }; }
  }, { ttl: 60000 });
  const items = (data?.items || []).filter((p) => p.id !== product.id).slice(0, 12);
  return { items, loading, merchant: !!data?.merchant };
}

export default function GoesWith({ items, loading, className = "" }) {
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  if (!loading && items.length === 0) return null;
  return (
    <section aria-label="Goes well with" className={className}>
      <h2 className="text-label font-semibold uppercase tracking-[0.06em] text-ink">Goes well with</h2>
      <div className="no-scrollbar -mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:-mx-0 sm:px-0" role="list">
        {loading || !ready
          ? Array.from({ length: 3 }, (_, i) => <div key={i} className="w-[9.5rem] shrink-0 sm:w-40"><CardSkeleton /></div>)
          : items.map((p) => <div key={p.id} role="listitem"><MiniProductCard product={p} /></div>)}
      </div>
    </section>
  );
}
