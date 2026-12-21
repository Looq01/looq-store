import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { adEvent, api } from "../../lib/api";
import { useSWR } from "../../lib/swr";
import { useStore } from "../../store/StoreProvider";
import StoreImg from "../../components/StoreImg";
import ProductCard from "../../components/ProductCard";
import useImpression from "../useImpression";

export const useSponsored = (context = {}, limit = 6, enabled = true) => {
  const { category, q } = context;
  return useSWR(enabled ? `ads:sponsored:${category || ""}:${q || ""}:${limit}` : null, () => api.adsSponsored({ category: category || undefined, q: q || undefined, limit }), { ttl: 60000, enabled });
};

/** A sponsored product as a normal product card with an "Ad" label. Impression after 1 s at ≥50% visible; click event on any link inside. */
export function SponsoredCard({ product, placement }) {
  const ref = useRef(null);
  useImpression(ref, true, () => adEvent({ kind: "impression", productId: product.id, placement }));
  return (
    <div ref={ref} className="h-full min-w-0" onClickCapture={(e) => { if (e.target.closest?.("a")) adEvent({ kind: "click", productId: product.id, placement }); }}>
      <ProductCard product={product} ad />
    </div>
  );
}

function Mini({ product, placement }) {
  const ref = useRef(null);
  const { money } = useStore();
  useImpression(ref, true, () => adEvent({ kind: "impression", productId: product.id, placement }));
  return (
    <div ref={ref} className="w-[140px] shrink-0">
      <Link to={`/product/${encodeURIComponent(product.handle)}`} onClick={() => adEvent({ kind: "click", productId: product.id, placement })} className="group block rounded-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
        <StoreImg src={product.images?.[0]} alt={product.title} ratio="3/4" maxWidth={140} sizes="140px" className="rounded-tile" />
        <p className="mt-1.5 truncate text-[12px] text-ink-muted">{product.title}</p>
        <p className="truncate text-[13px] font-semibold text-ink">{money(product.price, product.currency)}</p>
      </Link>
    </div>
  );
}

function SponsoredAd({ slot, ctx }) {
  const { placement, type } = slot;
  const { data, error } = useSponsored(ctx.context, 6);
  const items = data?.items || [];
  const { onFill, onEmpty } = ctx;
  useEffect(() => {
    if (error || (data && items.length === 0)) onEmpty();
    else if (items.length > 0) onFill();
  }, [data, error]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items.length) return null;
  if (type === "native_infeed") return <SponsoredCard product={items[(ctx.index || 0) % items.length]} placement={placement.id} />;
  return (
    <div className="no-scrollbar flex h-full items-start gap-3 overflow-x-auto" role="list" aria-label="Sponsored products">
      {items.map((p) => <div role="listitem" key={p.id}><Mini product={p} placement={placement.id} /></div>)}
    </div>
  );
}

const sponsored = {
  id: "sponsored",
  label: "Sponsored",
  /** First-party retail media: allowed without consent (no third-party scripts, no cross-site cookies). */
  canRun: () => true,
  render: (slot, ctx) => <SponsoredAd slot={slot} ctx={ctx} />,
};
export default sponsored;
