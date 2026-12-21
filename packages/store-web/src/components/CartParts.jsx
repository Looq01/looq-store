import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { Trash, Truck } from "@phosphor-icons/react";
import StoreImg from "./StoreImg";
import { percentOff } from "@looq-store/core";
import { useStore } from "../store/StoreProvider";
import QtyStepper from "./QtyStepper";

export function CartLineRow({ line, onNavigate, compact = false }) {
  const { money, setQty, removeItem, cart } = useStore();
  const off = percentOff(line.unitPrice, line.compareAtPrice);
  const max = line.maxQty ?? null;
  return (
    <div className="flex gap-3 py-4">
      <Link to={`/product/${encodeURIComponent(line.handle)}`} onClick={onNavigate} className={`block shrink-0 overflow-hidden rounded-tile ${compact ? "w-20" : "w-24 sm:w-28"}`}>
        <StoreImg src={line.image} alt={line.title} ratio="3/4" maxWidth={112} sizes="112px" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link to={`/product/${encodeURIComponent(line.handle)}`} onClick={onNavigate} className="line-clamp-2 text-body font-medium text-ink hover:underline">{line.title}</Link>
            {line.variantLabel && <p className="mt-0.5 text-caption text-ink-muted">{line.variantLabel}</p>}
          </div>
          <button type="button" aria-label={`Remove ${line.title}`} onClick={() => removeItem(line.variantId)} className="-mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-pill text-ink-muted transition-colors hover:bg-tile hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
            <Trash size={16} aria-hidden="true" />
          </button>
        </div>
        {!line.available && <p className="mt-1 text-caption font-medium text-danger">No longer available</p>}
        {line.available && max !== null && line.qty >= max && <p className="mt-1 text-caption text-warning">Max available quantity</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <QtyStepper size="sm" value={line.qty} max={max} onChange={(q) => setQty(line.variantId, q)} label={`Quantity for ${line.title}`} />
          <div className="text-right">
            <p className="text-body font-semibold text-ink">{money(line.lineTotal, cart.currency)}</p>
            {off > 0 && <p className="text-caption text-ink-muted line-through">{money(line.compareAtPrice * line.qty, cart.currency)}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** "Add ₹X more for free shipping" progress. */
export function FreeShippingBar({ className = "" }) {
  const { cart, source, money } = useStore();
  const reduced = useReducedMotion();
  const goal = source.freeShippingOver;
  if (!(goal > 0) || cart.itemCount === 0) return null;
  const left = Math.max(0, goal - cart.subtotal);
  const pct = Math.min(100, (cart.subtotal / goal) * 100);
  return (
    <div className={className} aria-live="polite">
      <p className="flex items-center gap-2 text-label text-ink">
        <Truck size={18} aria-hidden="true" />
        {left > 0 ? <span>Add <b>{money(left, cart.currency)}</b> more for free shipping</span> : <span className="font-semibold text-success">You've unlocked free shipping</span>}
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-pill bg-tile" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label="Progress to free shipping">
        <motion.div className={`h-full rounded-pill ${left > 0 ? "bg-ink" : "bg-success"}`} initial={false} animate={{ width: `${pct}%` }} transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 22 }} />
      </div>
    </div>
  );
}

export function CartTotals({ className = "" }) {
  const { cart, money } = useStore();
  return (
    <dl className={`space-y-2 text-body ${className}`}>
      <div className="flex justify-between"><dt className="text-ink-muted">Subtotal</dt><dd className="tabular-nums text-ink">{money(cart.subtotal, cart.currency)}</dd></div>
      <div className="flex justify-between"><dt className="text-ink-muted">Shipping</dt><dd className="tabular-nums text-ink">{cart.shipping === 0 ? "Free" : money(cart.shipping, cart.currency)}</dd></div>
      <div className="flex justify-between border-t border-border pt-3 text-[17px] font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(cart.total, cart.currency)}</dd></div>
    </dl>
  );
}
