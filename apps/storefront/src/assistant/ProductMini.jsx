import { memo } from "react";
import { Link } from "react-router-dom";
import { Plus } from "@phosphor-icons/react";
import { percentOff } from "@looq-store/shared";
import { useStore } from "../store/StoreProvider";
import { available } from "../lib/format";
import StoreImg from "../components/StoreImg";
import WishlistHeart from "../components/WishlistHeart";

/** Compact product card for chat answers: tap to open, add to bag (single-variant products), wishlist. */
function ProductMini({ product, onNavigate }) {
  const { money, addItem } = useStore();
  const url = `/product/${encodeURIComponent(product.handle)}`;
  const off = percentOff(product.price, product.compareAtPrice);
  const one = product.variants.length === 1 && available(product.variants[0]) ? product.variants[0] : null;
  const soldOut = !product.variants.some(available);
  return (
    <div className="relative w-[150px] shrink-0 snap-start rounded-tile border border-border bg-surface p-2 font-inter">
      <Link to={url} onClick={onNavigate} className="block rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
        <StoreImg src={product.images?.[0]} alt={product.title} ratio="3/4" maxWidth={150} sizes="150px" className="rounded-[6px]" />
        {product.brand && <p className="mt-2 truncate text-[10px] font-semibold uppercase tracking-[0.06em] text-ink">{product.brand}</p>}
        <p className="mt-0.5 line-clamp-2 min-h-[2.25rem] text-[12px] leading-[18px] text-ink-muted">{product.title}</p>
        <p className="mt-1 flex items-baseline gap-1.5 text-[13px]">
          <span className="font-semibold text-ink">{money(product.price, product.currency)}</span>
          {off > 0 && <span className="text-[11px] text-accent">{off}% off</span>}
        </p>
      </Link>
      <WishlistHeart product={product} overlay size={15} className="absolute right-3 top-3 !h-8 !w-8" />
      {soldOut ? (
        <p className="mt-2 text-center text-[11px] font-semibold text-ink-muted">Sold out</p>
      ) : one ? (
        <button type="button" onClick={() => addItem(product, one, 1)} aria-label={`Add ${product.title} to bag`} className="mt-2 inline-flex h-8 w-full items-center justify-center gap-1 rounded-tile bg-ink text-[12px] font-semibold text-bg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1">
          <Plus size={12} weight="bold" aria-hidden="true" /> Add to bag
        </button>
      ) : (
        <Link to={url} onClick={onNavigate} className="mt-2 inline-flex h-8 w-full items-center justify-center rounded-tile border border-border text-[12px] font-semibold text-ink hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">Choose options</Link>
      )}
    </div>
  );
}
export default memo(ProductMini);
