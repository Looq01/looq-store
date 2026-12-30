import { useStore } from "../../store/StoreProvider";
import StoreImg from "../../components/StoreImg";

/** Order lines + totals, shared by every checkout mode. */
export default function Summary({ deliveryFee, total, currency }) {
  const { cart, money } = useStore();
  return (
    <div className="space-y-4">
      <ul className="max-h-72 space-y-3 overflow-y-auto pr-1 pt-1.5">
        {cart.lines.map((l) => (
          <li key={l.variantId} className="flex items-center gap-3">
            <span className="relative block w-14 shrink-0">
              <StoreImg src={l.image} alt="" ratio="3/4" maxWidth={64} sizes="64px" className="rounded-tile" />
              <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-pill bg-ink px-1 text-xs font-semibold text-bg" aria-label={`Quantity ${l.qty}`}>{l.qty}</span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-label font-medium text-ink">{l.title}</p>
              {l.variantLabel && <p className="truncate text-caption text-ink-muted">{l.variantLabel}</p>}
            </div>
            <p className="text-label font-semibold tabular-nums">{money(l.lineTotal, currency)}</p>
          </li>
        ))}
      </ul>
      <dl className="space-y-2 border-t border-border pt-4 text-body">
        <div className="flex justify-between"><dt className="text-ink-muted">Subtotal</dt><dd className="tabular-nums">{money(cart.subtotal, currency)}</dd></div>
        <div className="flex justify-between"><dt className="text-ink-muted">Shipping</dt><dd className="tabular-nums">{deliveryFee === 0 ? "Free" : money(deliveryFee, currency)}</dd></div>
        <div className="flex justify-between border-t border-border pt-3 text-[17px] font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(total, currency)}</dd></div>
      </dl>
    </div>
  );
}
