import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { Check, Package, Prohibit } from "@phosphor-icons/react";
import { Badge, Skeleton } from "@looq-store/shared/ui";
import { api, getOrderToken } from "../lib/api";
import { useSWR } from "../lib/swr";
import { formatDateTime } from "../lib/format";
import StoreImg from "../components/StoreImg";
import { useStore } from "../store/StoreProvider";
import { useAuth } from "../auth/AuthProvider";
import usePageTitle from "../hooks/usePageTitle";
import Container from "../components/Container";
import ErrorState from "../components/ErrorState";
import TrackForm from "../components/TrackForm";

const STAGES = [
  { key: "placed", label: "Order placed", text: "We've received your order." },
  { key: "processing", label: "Processing", text: "Your items are being prepared." },
  { key: "shipped", label: "Shipped", text: "On its way to you." },
  { key: "delivered", label: "Delivered", text: "Enjoy! Delivered to your address." },
];
const STAGE_OF = { pending: 0, paid: 0, processing: 1, shipped: 2, delivered: 3 };
const PAY_LABEL = { unpaid: "Payment due", paid: "Paid", failed: "Payment failed", refunded: "Refunded" };

export default function OrderStatus() {
  const { id } = useParams();
  const { money } = useStore();
  const reduced = useReducedMotion();
  usePageTitle("Order status");
  const { user } = useAuth();
  const hasToken = !!getOrderToken(id) || !!user; // a logged-in shopper is identified by their session
  const { data: order, error, loading, refetch } = useSWR(`order:${id}`, () => api.order(id), { ttl: 5000, enabled: hasToken });

  useEffect(() => {
    if (!hasToken) return undefined;
    const t = setInterval(() => { if (document.visibilityState === "visible") refetch(); }, 60000);
    const f = () => refetch();
    window.addEventListener("focus", f);
    return () => { clearInterval(t); window.removeEventListener("focus", f); };
  }, [hasToken, refetch]);

  const needsVerify = !hasToken || (error && [401, 403, 404].includes(error.status) && !order);
  if (needsVerify) {
    return (
      <Container className="py-10 sm:py-16">
        <div className="mx-auto max-w-md">
          <h1 className="text-[28px] font-extrabold tracking-[-0.02em]">Find your order</h1>
          <p className="mb-6 mt-2 text-body text-ink-muted">For your privacy, please confirm the order number and the email or phone number you used at checkout.</p>
          <TrackForm />
        </div>
      </Container>
    );
  }
  if (loading) {
    return <Container className="py-10"><div className="mx-auto max-w-2xl space-y-4" role="status" aria-label="Loading order"><Skeleton className="h-9 w-56" rounded="rounded-pill" /><Skeleton className="h-48 w-full" rounded="rounded-card" /></div></Container>;
  }
  if (error && !order) return <Container className="py-10"><ErrorState error={error} onRetry={refetch} /></Container>;
  if (!order) return null;

  const cancelled = order.status === "cancelled" || order.status === "refunded";
  const stage = STAGE_OF[order.status] ?? 0;

  return (
    <Container className="py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-caption text-ink-muted">Placed {formatDateTime(order.createdAt)}</p>
            <h1 className="text-[28px] font-extrabold tracking-[-0.02em] sm:text-[34px]">Order #{order.number}</h1>
          </div>
          <Badge tone={order.paymentStatus === "paid" ? "light" : "dark"} className="!max-w-none">{PAY_LABEL[order.paymentStatus] || order.paymentStatus}</Badge>
        </div>

        {cancelled ? (
          <div role="status" className="mt-6 flex items-start gap-3 rounded-card border border-danger/30 bg-danger/5 p-4">
            <Prohibit size={22} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
            <div><p className="text-label font-semibold capitalize">Order {order.status}</p><p className="text-caption text-ink-muted">{order.status === "refunded" ? "Your payment has been refunded." : "This order was cancelled."} Need help? <Link to="/p/contact" className="underline">Contact us</Link>.</p></div>
          </div>
        ) : (
          <ol className="mt-8" aria-label="Order progress">
            {STAGES.map((s, i) => {
              const done = i < stage || (i === stage && order.status === "delivered");
              const current = i === stage && !done;
              return (
                <li key={s.key} className="relative flex gap-4 pb-8 last:pb-0" aria-current={current ? "step" : undefined}>
                  {i < STAGES.length - 1 && (
                    <span className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 overflow-hidden rounded bg-border" aria-hidden="true">
                      <motion.span className="block w-full bg-ink" initial={reduced ? false : { height: 0 }} animate={{ height: i < stage ? "100%" : 0 }} transition={{ duration: 0.6, delay: i * 0.15 }} />
                    </span>
                  )}
                  <motion.span
                    className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 ${done ? "border-ink bg-ink text-bg" : current ? "border-accent bg-surface text-accent" : "border-border bg-surface text-ink-muted"}`}
                    initial={reduced ? false : { scale: 0.7 }} animate={{ scale: 1 }} transition={{ delay: i * 0.1, type: "spring", stiffness: 300, damping: 20 }}
                  >
                    {done ? <Check size={16} weight="bold" aria-hidden="true" /> : current ? <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-accent" /> : <Package size={14} aria-hidden="true" />}
                  </motion.span>
                  <div className="pt-0.5">
                    <p className={`text-body font-semibold ${i <= stage ? "text-ink" : "text-ink-muted"}`}>{s.label}</p>
                    <p className="text-caption text-ink-muted">{s.text}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <section className="mt-10 rounded-card border border-border p-5" aria-label="Items">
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
            <div className="flex justify-between"><dt className="text-ink-muted">Shipping ({order.delivery})</dt><dd className="tabular-nums">{order.shipping === 0 ? "Free" : money(order.shipping, order.currency)}</dd></div>
            <div className="flex justify-between text-[17px] font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(order.total, order.currency)}</dd></div>
          </dl>
          <p className="mt-4 text-caption text-ink-muted">Shipping to {order.address.fullName}, {order.address.city}, {order.address.state} {order.address.pincode} · {order.paymentMethod === "cod" ? "Cash on delivery" : "Card payment"}</p>
        </section>
        <p className="mt-6 text-center text-caption text-ink-muted">Questions? <Link to="/p/contact" className="underline">Contact us</Link> with your order number.</p>
      </div>
    </Container>
  );
}
