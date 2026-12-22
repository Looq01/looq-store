import { useEffect, useMemo, useRef } from "react";
import useInfiniteProducts from "../hooks/useInfiniteProducts";
import { useStore } from "../store/StoreProvider";
import ProductGrid from "./ProductGrid";
import { CardSkeleton } from "./Skeletons";

const ALL = {};

/**
 * Shown under a listing once its own results run out: the rest of the shop, loading as the shopper scrolls,
 * so a category with five products never ends in a dead stop. Products already shown above are skipped.
 */
export default function MoreProducts({ exclude = [], title, side = false }) {
  const { config } = useStore();
  const { items, loading, loadingMore, hasMore, loadMore, moreError } = useInfiniteProducts(ALL);
  const skip = useMemo(() => new Set(exclude.map((p) => p.id)), [exclude]);
  const rest = useMemo(() => items.filter((p) => !skip.has(p.id)), [items, skip]);

  const sentinel = useRef(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || loadingMore || moreError || loading || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) loadMore(); }, { rootMargin: "0px 0px 150% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loadingMore, moreError, loading, items.length, loadMore]);

  // A page that is entirely made of products shown above: fetch the next one straight away.
  useEffect(() => { if (!loading && !loadingMore && hasMore && rest.length < 8) loadMore(); }, [loading, loadingMore, hasMore, rest.length, loadMore]);

  if (!loading && !hasMore && rest.length === 0) return null;
  return (
    <section aria-labelledby="more-products" className="mt-12 border-t border-border pt-8 sm:mt-16 sm:pt-10">
      <h2 id="more-products" className="mb-5 text-[20px] font-bold tracking-[-0.01em] text-ink sm:mb-6 sm:text-[24px]">{title || `More from ${config?.storeName || "the shop"}`}</h2>
      {loading && rest.length === 0 ? <ProductGrid loading skeletons={side ? 8 : 6} side={side} /> : <ProductGrid products={rest} side={side} />}
      <div ref={sentinel} aria-hidden="true" className="h-px" />
      {loadingMore && <div className={`ls-grid mt-6 ${side ? "ls-grid--side" : ""}`} role="status" aria-label="Loading more products">{Array.from({ length: 4 }, (_, i) => <CardSkeleton key={i} className={i >= 2 ? "max-md:hidden" : ""} />)}</div>}
      {!hasMore && !loadingMore && rest.length > 0 && <p className="mt-10 text-center text-label text-ink-muted" role="status">That's everything in the shop for now.</p>}
    </section>
  );
}
