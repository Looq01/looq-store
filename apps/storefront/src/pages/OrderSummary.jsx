import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Check, Copy, Printer, WarningCircle } from "@phosphor-icons/react";
import { Button, EmptyState } from "@looq-store/shared/ui";
import { formatMoney } from "@looq-store/shared";
import { copyText, decodeOrder } from "../lib/chatOrder";
import usePageTitle from "../hooks/usePageTitle";
import Container from "../components/Container";
import PoweredBy from "../components/PoweredBy";

const when = (ts) => {
  if (!ts) return "";
  try { return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(ts)); } catch { return ""; }
};

/**
 * /o#<base64url order>: a read-only summary of a chat order. Works with no server: everything shown comes from the link.
 * The hash is untrusted, so it is only ever decoded, validated and printed as text (React escapes it); it never becomes a URL or markup.
 */
export default function OrderSummary() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const order = useMemo(() => decodeOrder(hash), [hash]);
  const [copied, setCopied] = useState(false);
  usePageTitle(order?.ref ? `Order ${order.ref}` : "Order summary");
  useEffect(() => { if (!copied) return undefined; const t = setTimeout(() => setCopied(false), 1800); return () => clearTimeout(t); }, [copied]);

  if (!order) {
    return (
      <Container size="narrow" className="py-16">
        <EmptyState icon={WarningCircle} title="This order link isn't valid" description="It may be cut off or damaged. Ask the sender to share it again." actionLabel="Go to the store" onAction={() => navigate("/")} />
      </Container>
    );
  }

  const money = (n) => formatMoney(n, order.currency);
  const subtotal = Math.round(order.items.reduce((t, i) => t + i.unit * i.qty, 0) * 100) / 100;
  const c = order.customer;
  const asText = () => [
    order.store && `Order ${order.ref || ""} - ${order.store}`.trim(),
    ...order.items.map((i) => `${i.qty} x ${i.title}${i.variant ? ` (${i.variant})` : ""} - ${money(i.unit * i.qty)}`),
    `Total: ${money(order.total)}`,
    c.name && `Name: ${c.name}`, c.phone && `Phone: ${c.phone}`, c.address && `Address: ${c.address}`, c.note && `Note: ${c.note}`,
  ].filter(Boolean).join("\n");

  return (
    <Container size="narrow" className="py-8 sm:py-12">
      <article aria-label="Order summary" className="mx-auto max-w-xl rounded-card border border-border bg-surface p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-caption uppercase tracking-[0.08em] text-ink-muted">Order summary</p>
            <h1 className="mt-1 break-words text-[24px] font-extrabold leading-8 tracking-[-0.02em]">{order.store || "Order"}</h1>
            {order.ref && <p className="mt-1 text-body text-ink-muted">Reference <b className="select-all rounded-tile bg-tile px-2 py-0.5 font-mono text-ink">{order.ref}</b></p>}
            {when(order.ts) && <p className="mt-1 text-caption text-ink-muted">{when(order.ts)}</p>}
          </div>
          <div className="ls-noprint flex gap-2">
            <Button variant="secondary" size="sm" icon={copied ? Check : Copy} onClick={() => copyText(asText()).then((ok) => ok && setCopied(true))}>{copied ? "Copied" : "Copy"}</Button>
            <Button variant="secondary" size="sm" icon={Printer} onClick={() => window.print()}>Print</Button>
          </div>
        </div>

        <ul className="mt-5 divide-y divide-border border-y border-border">
          {order.items.map((i, k) => (
            <li key={k} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="break-words text-body font-medium text-ink">{i.title}</p>
                <p className="text-caption text-ink-muted">{i.variant ? `${i.variant} · ` : ""}{i.qty} x {money(i.unit)}</p>
              </div>
              <p className="shrink-0 text-body font-semibold tabular-nums">{money(i.unit * i.qty)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1.5 text-body">
          {order.total !== subtotal && <div className="flex justify-between"><dt className="text-ink-muted">Items</dt><dd className="tabular-nums">{money(subtotal)}</dd></div>}
          <div className="flex justify-between text-[17px] font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(order.total)}</dd></div>
        </dl>

        {(c.name || c.phone || c.address || c.note) && (
          <dl className="mt-5 space-y-2 rounded-tile bg-tile p-4 text-body">
            {[["Name", c.name], ["Phone", c.phone], ["Address", c.address], ["Note", c.note]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="flex gap-3"><dt className="w-16 shrink-0 text-ink-muted">{k}</dt><dd className="min-w-0 flex-1 whitespace-pre-line break-words text-ink">{v}</dd></div>
            ))}
          </dl>
        )}

        <p className="mt-5 text-caption text-ink-muted">This summary was made from an order link. It is not a receipt and does not show whether the order was paid.</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <Link to="/" className="ls-noprint text-label font-semibold underline underline-offset-4">Go to the store</Link>
          <PoweredBy className="hidden print:inline-flex" />
        </div>
      </article>
    </Container>
  );
}
