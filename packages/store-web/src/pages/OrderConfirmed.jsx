import { Link, useLocation, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@looq-store/core/ui";
import { api } from "../lib/api";
import { useSWR } from "../lib/swr";
import StoreImg from "../components/StoreImg";
import { useStore } from "../store/StoreProvider";
import usePageTitle from "../hooks/usePageTitle";
import Container from "../components/Container";

function AnimatedCheck() {
  const reduced = useReducedMotion();
  return (
    <motion.div initial={reduced ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-success/10">
      <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
        <motion.circle cx="22" cy="22" r="19" stroke="#2F7D4F" strokeWidth="3" initial={reduced ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, ease: "easeOut" }} />
        <motion.path d="M13 23l7 7 12-14" stroke="#2F7D4F" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" initial={reduced ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.5, ease: "easeOut" }} />
      </svg>
    </motion.div>
  );
}

export default function OrderConfirmed() {
  const { id } = useParams();
  const { state } = useLocation();
  const { money, config } = useStore();
  usePageTitle("Order confirmed");
  const { data } = useSWR(`order:${id}`, () => api.order(id), { ttl: 10000 });
  const order = data || state?.order;

  return (
    <Container className="py-10 sm:py-16">
      <div className="mx-auto max-w-xl text-center">
        <AnimatedCheck />
        <h1 className="mt-6 text-[28px] font-extrabold tracking-[-0.02em] sm:text-[34px]">Thank you for your order!</h1>
        {order ? (
          <p className="mt-2 text-body text-ink-muted">
            Order <b className="text-ink">#{order.number}</b> is confirmed. {order.paymentMethod === "cod" ? "Please keep the amount ready for when it arrives." : "Your payment was received."}
          </p>
        ) : (
          <p className="mt-2 text-body text-ink-muted">Your order has been placed. We'll take it from here, {config.storeName} thanks you.</p>
        )}
      </div>

      {order && (
        <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.5 }} className="mx-auto mt-8 max-w-xl rounded-card border border-border p-5 text-left" aria-label="Order summary">
          <ul className="divide-y divide-border">
            {order.lines.map((l) => (
              <li key={l.variantId} className="flex items-center gap-3 py-3 first:pt-0">
                <span className="block w-14 shrink-0"><StoreImg src={l.image} alt="" ratio="3/4" maxWidth={64} sizes="64px" className="rounded-tile" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-label font-medium">{l.title}</p>
                  <p className="text-caption text-ink-muted">{l.variantLabel ? `${l.variantLabel} · ` : ""}Qty {l.qty}</p>
                </div>
                <p className="text-label font-semibold tabular-nums">{money(l.lineTotal, order.currency)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1.5 border-t border-border pt-4 text-body">
            <div className="flex justify-between"><dt className="text-ink-muted">Subtotal</dt><dd className="tabular-nums">{money(order.subtotal, order.currency)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">Shipping</dt><dd className="tabular-nums">{order.shipping === 0 ? "Free" : money(order.shipping, order.currency)}</dd></div>
            <div className="flex justify-between text-[17px] font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(order.total, order.currency)}</dd></div>
          </dl>
          <p className="mt-4 text-caption text-ink-muted">Delivering to {order.address.fullName}, {order.address.city}, {order.address.state} {order.address.pincode}</p>
        </motion.section>
      )}

      <div className="mx-auto mt-8 flex max-w-xl flex-col gap-2 sm:flex-row sm:justify-center">
        {order && <Link to={`/order/${encodeURIComponent(order.id)}`}><Button variant="secondary" size="lg" fullWidth>View order status</Button></Link>}
        <Link to="/shop"><Button size="lg" fullWidth>Continue shopping</Button></Link>
      </div>
    </Container>
  );
}
