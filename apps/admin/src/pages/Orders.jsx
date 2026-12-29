import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowSquareOut, Check, Envelope, MagnifyingGlass, MapPin, Phone, Receipt, WhatsappLogo, X } from "@phosphor-icons/react";
import { Chip, EmptyState, Select, toast } from "@looq-store/shared/ui";
import { ORDER_STATUSES, formatMoney } from "@looq-store/shared";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { errMsg, fmtDateTime, useAsync } from "../lib/util";
import { Card, CopyButton, DataTable, Drawer, ErrorState, Notice, PageHeader, Pagination, StatusPill, TableSkeleton, Thumb } from "../components/common";
import { Button } from "@looq-store/shared/ui";
import { OWNER_STATUSES, isOffPlatform, paymentLabel, statusLabel, whatsappReplyLink } from "../lib/orderModes";

const LIMIT = 20;
const STEPS = [
  { key: "placed", label: "Placed", statuses: ["awaiting_payment", "pending", "paid"] },
  { key: "processing", label: "Processing", statuses: ["processing"] },
  { key: "shipped", label: "Shipped", statuses: ["shipped"] },
  { key: "delivered", label: "Delivered", statuses: ["delivered"] },
];
const stepIndex = (status) => STEPS.findIndex((s) => s.statuses.includes(status));
const FILTER_STATUSES = [...ORDER_STATUSES];
const PAY_FILTERS = [{ value: "", label: "All payments" }, { value: "cod", label: "COD" }, { value: "chat", label: "Chat" }, { value: "upi", label: "UPI" }, { value: "link", label: "Link" }, { value: "other", label: "Card / other" }];
const payFilterOf = (m) => (["cod", "chat", "upi", "link"].includes(m) ? m : "other");
/** Payment filters worth showing: the ways of paying this shop has switched on, plus any method present in the orders on screen. */
const payFiltersFor = (modes, orders) => {
  const seen = new Set((orders || []).map((o) => payFilterOf(o.paymentMethod)));
  if (!modes) return PAY_FILTERS;
  const on = new Set();
  if (modes.hosted?.enabled) { on.add("cod"); on.add("other"); }
  if (modes.chat?.enabled) on.add("chat");
  if (modes.ownPayment?.enabled) { on.add("upi"); on.add("link"); on.add("other"); }
  return PAY_FILTERS.filter((p) => !p.value || on.has(p.value) || seen.has(p.value));
};
/** Statuses offered in the dropdown. Chat / UPI / link orders use the owner list; the current status is always included. */
const statusOptions = (o) => {
  const base = isOffPlatform(o) ? OWNER_STATUSES : ORDER_STATUSES;
  const list = base.includes(o.status) ? base : [o.status, ...base];
  return list.map((s) => ({ value: s, label: statusLabel(s) }));
};
const items = (o) => o.lines?.reduce((n, l) => n + l.qty, 0) || 0;

function Stepper({ status }) {
  const dead = status === "cancelled" || status === "refunded";
  const idx = dead ? -1 : stepIndex(status);
  return (
    <ol className="flex items-start" aria-label="Order progress">
      {STEPS.map((s, i) => {
        const done = idx >= i;
        const current = idx === i;
        return (
          <li key={s.key} className="relative flex flex-1 flex-col items-center gap-1.5 text-center">
            {i > 0 && (
              <span className="absolute right-1/2 top-3 h-0.5 w-full bg-border" aria-hidden="true">
                <motion.span className="block h-full origin-left bg-ink" initial={false} animate={{ scaleX: idx >= i ? 1 : 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} />
              </span>
            )}
            <motion.span
              initial={false}
              animate={{ scale: current ? 1.12 : 1 }}
              className={`relative z-10 grid h-6 w-6 place-items-center rounded-full border-2 text-[10px] ${done ? "border-ink bg-ink text-bg" : "border-border bg-surface text-ink-muted"} ${dead ? "opacity-40" : ""}`}
            >
              {done ? <Check size={12} weight="bold" aria-hidden="true" /> : i + 1}
            </motion.span>
            <span className={`text-caption ${done ? "font-semibold text-ink" : "text-ink-muted"}`}>{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1 text-body">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right text-ink">{children}</dd>
    </div>
  );
}

function OrderDrawer({ order, onClose, onStatus, canWrite, busy = false, sourceLabel, storeName }) {
  const open = !!order;
  const last = useRef(order);
  if (order) last.current = order;
  const o = order || last.current; // keep content while the drawer animates out
  const a = o?.address;
  const waLink = o && isOffPlatform(o) ? whatsappReplyLink(o, storeName) : "";
  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-2xl"
      title={o ? `Order #${o.number}` : "Order"}
      subtitle={o && <span className="flex flex-wrap items-center gap-2"><StatusPill status={o.status} /><span>{fmtDateTime(o.createdAt)}</span></span>}
    >
      {o && (
        <div className="flex flex-col gap-4">
          {!canWrite && (
            <Notice tone="info" title="Read-only source">
              {sourceLabel} can't be written to, so order statuses can't be changed here.
            </Notice>
          )}

          <section className="rounded-card border border-border p-4">
            <div className="mb-5"><Stepper status={o.status} /></div>
            {(o.status === "cancelled" || o.status === "refunded") && (
              <p className="mb-4 rounded-tile bg-danger/10 px-3 py-2 text-label text-danger">This order is {o.status}.</p>
            )}
            <div className="flex flex-col gap-1.5">
              <span className="text-label text-ink">Change status</span>
              <Select value={o.status} onChange={(v) => v !== o.status && onStatus(o, v)} options={statusOptions(o)} disabled={!canWrite || busy} label="Order status" />
            </div>
            {isOffPlatform(o) && (
              <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
                <p className="text-label text-ink">
                  {o.paymentStatus === "unpaid" && o.status === "pending" ? "Waiting for the customer's payment. Mark it paid once the money reaches you." : "This order came through chat or your own payment provider, so you update it here."}
                </p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Quick status">
                  {OWNER_STATUSES.map((st) => (
                    <Button key={st} size="sm" variant={st === "cancelled" ? "ghost" : "secondary"} disabled={!canWrite || busy || o.status === st} onClick={() => onStatus(o, st)}>
                      {st === "paid" ? "Mark paid" : st === "cancelled" ? "Cancel order" : `Mark ${st}`}
                    </Button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {waLink ? (
                    <>
                      <CopyButton text={waLink} label="Copy WhatsApp reply" />
                      <a href={waLink} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-pill px-3 text-label text-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
                        <WhatsappLogo size={16} aria-hidden="true" /> Open in WhatsApp <ArrowSquareOut size={14} aria-hidden="true" />
                      </a>
                    </>
                  ) : (
                    <span className="text-caption text-ink-muted">No usable phone number on this order, so a WhatsApp reply can't be prepared.</span>
                  )}
                </div>
                {waLink && <p className="text-caption text-ink-muted">The link opens a chat with the customer and a message about the current status ({statusLabel(o.status).toLowerCase()}) ready to send.</p>}
              </div>
            )}
          </section>

          <section className="rounded-card border border-border">
            <h3 className="border-b border-border px-4 py-3 text-label font-semibold text-ink">Items ({items(o)})</h3>
            <ul>
              {o.lines.map((l, i) => (
                <li key={`${l.variantId}-${i}`} className="flex items-center gap-3 border-b border-border/70 px-4 py-3 last:border-0">
                  <Thumb src={l.image} size="h-14 w-14" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-semibold text-ink">{l.title}</p>
                    <p className="truncate text-caption text-ink-muted">{[l.variantLabel, l.sku].filter(Boolean).join(" · ") || "—"}</p>
                    <p className="text-caption text-ink-muted">{l.qty} × {formatMoney(l.unitPrice, o.currency)}</p>
                  </div>
                  <span className="text-body font-semibold tabular-nums">{formatMoney(l.lineTotal, o.currency)}</span>
                </li>
              ))}
            </ul>
            <dl className="border-t border-border px-4 py-3">
              <Row label="Subtotal">{formatMoney(o.subtotal, o.currency)}</Row>
              <Row label={`Shipping (${o.delivery})`}>{o.shipping ? formatMoney(o.shipping, o.currency) : "Free"}</Row>
              <div className="mt-1 flex items-baseline justify-between border-t border-border pt-2 text-title"><dt>Total</dt><dd className="tabular-nums">{formatMoney(o.total, o.currency)}</dd></div>
            </dl>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-card border border-border p-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-label font-semibold text-ink"><MapPin size={16} aria-hidden="true" /> Ship to</h3>
              <address className="not-italic text-body text-ink">
                <p className="font-semibold">{a?.fullName}</p>
                <p>{a?.line1}</p>
                {a?.line2 && <p>{a.line2}</p>}
                <p>{[a?.city, a?.state].filter(Boolean).join(", ")} {a?.pincode}</p>
                <p>{a?.country}</p>
              </address>
              <div className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3 text-body">
                {a?.phone && <a href={`tel:${a.phone}`} className="inline-flex items-center gap-2 text-ink hover:underline"><Phone size={16} className="text-ink-muted" aria-hidden="true" />{a.phone}</a>}
                {a?.email && <a href={`mailto:${a.email}`} className="inline-flex items-center gap-2 break-all text-ink hover:underline"><Envelope size={16} className="text-ink-muted" aria-hidden="true" />{a.email}</a>}
              </div>
            </section>
            <section className="rounded-card border border-border p-4">
              <h3 className="mb-2 text-label font-semibold text-ink">Payment</h3>
              <dl>
                <Row label="Method">{paymentLabel(o.paymentMethod)}</Row>
                <Row label="Status"><StatusPill status={o.paymentStatus} /></Row>
                {o.paymentRef && <Row label="Reference"><code className="text-caption">{o.paymentRef}</code></Row>}
                <Row label="Delivery"><span className="capitalize">{o.delivery}</span></Row>
                <Row label="Updated">{fmtDateTime(o.updatedAt)}</Row>
              </dl>
            </section>
          </div>
        </div>
      )}
    </Drawer>
  );
}

export default function Orders() {
  const { info, storefront } = useAdmin();
  const canWrite = !!info?.capabilities?.write;
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("");
  const [payFilter, setPayFilter] = useState("");
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(null);
  const [busyIds, setBusyIds] = useState({});

  useEffect(() => { setPage(1); }, [status]);
  const list = useAsync(() => api.orders({ status, page, limit: LIMIT }), [status, page]);
  const data = list.data;

  // deep link from the dashboard: /orders?open=<id>
  const openId = params.get("open");
  useEffect(() => {
    if (!openId) return;
    params.delete("open");
    setParams(params, { replace: true });
    api.order(openId).then(setSelected).catch((e) => toast.error(errMsg(e)));
  }, [openId, params, setParams]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const all = (data?.items || []).filter((o) => !payFilter || payFilterOf(o.paymentMethod) === payFilter);
    if (!term) return all;
    return all.filter((o) => `${o.number} ${o.address?.fullName || ""} ${o.address?.phone || ""}`.toLowerCase().includes(term));
  }, [data, q, payFilter]);

  const changeStatus = async (order, next) => {
    if (busyIds[order.id]) return; // one change at a time per order
    if ((next === "cancelled" || next === "refunded") && !window.confirm(`${next === "cancelled" ? "Cancel" : "Refund"} order #${order.number}? This tells the customer and can't be undone from here.`)) return;
    setBusyIds((b) => ({ ...b, [order.id]: true }));
    const prev = order.status;
    const patch = (st) => {
      setSelected((s) => (s && s.id === order.id ? { ...s, status: st } : s));
      list.setData((cur) => cur && { ...cur, items: cur.items.map((x) => (x.id === order.id ? { ...x, status: st } : x)) });
    };
    patch(next); // optimistic
    try {
      const updated = await api.setOrderStatus(order.id, next);
      if (updated && updated.id) {
        setSelected((s) => (s && s.id === order.id ? updated : s));
        list.setData((cur) => cur && { ...cur, items: cur.items.map((x) => (x.id === order.id ? updated : x)) });
      }
      toast.success(`Order #${order.number} marked ${statusLabel(next).toLowerCase()}`);
    } catch (e) {
      patch(prev);
      toast.error(errMsg(e, "Couldn't update the order"));
    } finally {
      setBusyIds((b) => { const { [order.id]: _, ...rest } = b; return rest; });
    }
  };

  const columns = [
    { key: "no", header: "Order", render: (o) => <span className="font-semibold">#{o.number}</span> },
    { key: "cust", header: "Customer", render: (o) => <div className="min-w-0 max-w-[200px]"><p className="truncate">{o.address?.fullName}</p><p className="truncate text-caption text-ink-muted">{o.address?.city}</p></div> },
    { key: "date", header: "Date", render: (o) => <span className="whitespace-nowrap text-ink-muted">{fmtDateTime(o.createdAt)}</span> },
    { key: "items", header: "Items", align: "right", render: (o) => items(o) },
    { key: "pay", header: "Payment", render: (o) => <span className="text-ink-muted">{paymentLabel(o.paymentMethod)} · {String(o.paymentStatus || "").replace(/_/g, " ")}</span> },
    { key: "total", header: "Total", align: "right", render: (o) => <span className="font-semibold">{formatMoney(o.total, o.currency)}</span> },
    { key: "status", header: "Status", render: (o) => <StatusPill status={o.status} /> },
  ];
  const mobileCard = (o) => (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-body font-semibold text-ink">#{o.number}</span>
        <StatusPill status={o.status} />
      </div>
      <p className="truncate text-body text-ink">{o.address?.fullName} <span className="text-ink-muted">· {o.address?.city}</span></p>
      <div className="flex items-center justify-between text-caption text-ink-muted">
        <span>{fmtDateTime(o.createdAt)} · {items(o)} item(s) · {paymentLabel(o.paymentMethod)}</span>
        <span className="text-body font-semibold tabular-nums text-ink">{formatMoney(o.total, o.currency)}</span>
      </div>
    </div>
  );

  return (
    <>
      <PageHeader title="Orders" description="Everything shoppers have bought. Click an order for the full address and payment details." />
      {!canWrite && info && (
        <Notice tone="warning" title="Orders are read-only" className="mb-4">
          {info.label} can't be written to, so you can view orders but not change their status.
        </Notice>
      )}
      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-border p-4">
          <div className="max-w-md">
            <div className="flex h-11 items-center gap-2 rounded-pill border border-border bg-surface px-4 focus-within:border-ink focus-within:ring-2 focus-within:ring-ink/20">
              <MagnifyingGlass size={18} className="text-ink-muted" aria-hidden="true" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order number or name…" aria-label="Search orders" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-muted" />
              {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="text-ink-muted hover:text-ink"><X size={16} /></button>}
            </div>
          </div>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-0.5" role="group" aria-label="Filter by status">
            <Chip label="All" selected={status === ""} onClick={() => setStatus("")} />
            {FILTER_STATUSES.map((s) => <Chip key={s} label={statusLabel(s)} selected={status === s} onClick={() => setStatus(s)} />)}
          </div>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-0.5" role="group" aria-label="Filter by payment method">
            {payFiltersFor(storefront?.orderModes, data?.items).map((p) => <Chip key={p.value || "all"} label={p.label} selected={payFilter === p.value} onClick={() => setPayFilter(p.value)} />)}
          </div>
        </div>

        {list.loading && !data ? (
          <TableSkeleton />
        ) : list.error && !data ? (
          <ErrorState error={list.error} onRetry={list.reload} title="Couldn't load orders" />
        ) : rows.length === 0 ? (
          <EmptyState icon={Receipt} title={q || status || payFilter ? "No orders match" : "No orders yet"} description={q || payFilter ? "Search and payment filters cover the orders on this page. Try another page or clear them." : status ? "No orders with this status." : "Orders will show up here as soon as someone checks out."} />
        ) : (
          <div className={list.loading ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={list.loading}>
            <DataTable columns={columns} rows={rows} rowKey={(o) => o.id} mobileCard={mobileCard} onRowClick={setSelected} />
            <Pagination page={data.page || page} limit={data.limit || LIMIT} total={data.total} onPage={setPage} />
          </div>
        )}
      </Card>

      <OrderDrawer order={selected} onClose={() => setSelected(null)} onStatus={changeStatus} canWrite={canWrite} busy={!!(selected && busyIds[selected.id])} sourceLabel={info?.label || "This source"} storeName={storefront?.storeName} />
    </>
  );
}
