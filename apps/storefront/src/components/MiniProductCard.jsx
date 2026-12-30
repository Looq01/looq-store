import { memo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Plus } from "@phosphor-icons/react";
import { percentOff } from "@looq-store/shared";
import { Truncate } from "@looq-store/shared/ui";
import { useStore } from "../store/StoreProvider";
import { available } from "../lib/format";
import StoreImg from "./StoreImg";

/** Compact card with a one-tap add: adds directly when there is a single purchasable variant, otherwise opens the product to choose. */
function MiniProductCard({ product, onNavigate }) {
  const { money, addItem } = useStore();
  const navigate = useNavigate();
  const [done, setDone] = useState(false);
  const url = `/product/${encodeURIComponent(product.handle)}`;
  const soldOut = product.stock === 0 || !product.variants.some(available);
  const direct = product.variants.length === 1 && available(product.variants[0]) ? product.variants[0] : null;
  const off = percentOff(product.price, product.compareAtPrice);
  const varies = product.variants.some((v) => v.price !== product.price);
  const add = async () => {
    if (soldOut) return;
    if (!direct) { onNavigate?.(); navigate(url); return; }
    const ok = await addItem(product, direct, 1);
    if (ok) { setDone(true); setTimeout(() => setDone(false), 1400); }
  };
  return (
    <div className="flex w-[9.5rem] shrink-0 snap-start flex-col font-inter sm:w-40">
      <Link to={url} onClick={onNavigate} className="block rounded-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
        <StoreImg src={product.images?.[0]} alt="" ratio="3/4" maxWidth={160} sizes="160px" className="rounded-tile" />
        <Truncate className="mt-2 text-[13px] leading-[18px] text-ink">{product.title}</Truncate>
        <p className="mt-0.5 flex items-baseline gap-1.5 text-[13px]"><span className="font-semibold text-ink">{varies && "From "}{money(product.price, product.currency)}</span>{off > 0 && <span className="text-xs text-ink-muted line-through">{money(product.compareAtPrice, product.currency)}</span>}</p>
      </Link>
      <button type="button" disabled={soldOut} onClick={add} aria-label={soldOut ? `${product.title} is sold out` : direct ? `Add ${product.title} to bag` : `Choose options for ${product.title}`}
        className="mt-2 inline-flex h-8 max-lg:h-11 items-center justify-center gap-1 rounded-tile border border-border bg-surface text-[12px] font-semibold text-ink hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-45">
        {done ? <Check size={14} weight="bold" aria-hidden="true" /> : <Plus size={14} weight="bold" aria-hidden="true" />}
        {soldOut ? "Sold out" : done ? "Added" : direct ? "Add" : "Options"}
      </button>
    </div>
  );
}
export default memo(MiniProductCard);
