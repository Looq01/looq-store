import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Lock, MagnifyingGlass, Package, Plus, X } from "@phosphor-icons/react";
import { Button, Chip, EmptyState, Switch, toast } from "@looq-store/shared/ui";
import { formatMoney } from "@looq-store/shared";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { errMsg, fmtNum, useAsync, useDebounced } from "../lib/util";
import { Card, DataTable, ErrorState, Notice, PageHeader, Pagination, Pill, StatusPill, TableSkeleton, Thumb } from "../components/common";
import ProductDrawer from "../components/ProductDrawer";

const LIMIT = 20;
const STATUSES = [{ v: "", l: "All" }, { v: "active", l: "Active" }, { v: "draft", l: "Draft" }, { v: "archived", l: "Archived" }];

export default function Products() {
  const { info } = useAdmin();
  const caps = info?.capabilities || {};
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounced(q, 300);
  const [drawer, setDrawer] = useState({ open: false, product: null, isNew: false });

  useEffect(() => { setPage(1); }, [dq, status]);

  const list = useAsync(() => api.products({ q: dq, status, page, limit: LIMIT }), [dq, status, page]);
  const data = list.data;
  const items = data?.items || [];

  const openNew = useCallback(() => setDrawer({ open: true, product: null, isNew: true }), []);
  useEffect(() => {
    if (params.get("new") === "1") {
      params.delete("new");
      setParams(params, { replace: true });
      if (caps.catalogEdit) openNew();
    }
  }, [params, setParams, caps.catalogEdit, openNew]);

  const close = () => setDrawer((d) => ({ ...d, open: false }));

  const onStock = async (product, variant, change) => {
    const res = await api.adjustStock(product.id, { variantId: variant.id, ...change });
    let updated;
    if (res && Array.isArray(res.variants)) updated = res;
    else {
      const variants = product.variants.map((v) => (v.id !== variant.id ? v : { ...v, stock: change.stock !== undefined ? change.stock : (v.stock ?? 0) + change.delta }));
      const tracked = variants.every((v) => v.stock !== null);
      updated = { ...product, variants, stock: tracked ? variants.reduce((n, v) => n + v.stock, 0) : null };
    }
    setDrawer((d) => ({ ...d, product: updated }));
    list.setData((cur) => cur && { ...cur, items: cur.items.map((p) => (p.id === product.id ? updated : p)) });
    list.reload();
  };

  /** The sponsored flag lives in the server's own store (never the product source), so it works on every source. */
  const onSponsored = async (product, sponsored) => {
    const apply = (v) => {
      list.setData((cur) => cur && { ...cur, items: cur.items.map((p) => (p.id === product.id ? { ...p, sponsored: v } : p)) });
      setDrawer((d) => (d.product && d.product.id === product.id ? { ...d, product: { ...d.product, sponsored: v } } : d));
    };
    apply(sponsored);
    try {
      await api.setSponsored(product.id, sponsored);
      toast.success(sponsored ? "Marked as sponsored — shows with an Ad label" : "No longer sponsored");
    } catch (e) {
      apply(!sponsored);
      toast.error(errMsg(e));
    }
  };

  const columns = useMemo(() => [
    { key: "img", header: "", className: "w-16", render: (p) => <Thumb src={p.images?.[0]} /> },
    { key: "title", header: "Product", render: (p) => (<div className="min-w-0 max-w-[280px]"><p className="truncate font-semibold">{p.title}</p><p className="truncate text-caption text-ink-muted">/{p.handle}</p></div>) },
    { key: "cat", header: "Category", render: (p) => <span className="block max-w-[200px] truncate text-ink-muted" title={(p.categoryPath?.length ? p.categoryPath : [p.category]).filter(Boolean).join(" > ")}>{p.category || "—"}</span> },
    { key: "price", header: "Price", align: "right", render: (p) => (<span className="font-semibold">{formatMoney(p.price, p.currency)}{p.compareAtPrice > p.price && <span className="ml-1.5 text-caption font-normal text-ink-muted line-through">{formatMoney(p.compareAtPrice, p.currency)}</span>}</span>) },
    { key: "stock", header: "Stock", align: "right", render: (p) => (p.stock === null ? <span className="text-ink-muted">Untracked</span> : <span className={p.stock <= 0 ? "font-semibold text-danger" : p.stock <= 5 ? "font-semibold text-warning" : ""}>{fmtNum(p.stock)}</span>) },
    { key: "status", header: "Status", render: (p) => <StatusPill status={p.status} /> },
    {
      key: "sponsored", header: "Sponsored",
      render: (p) => (
        <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} className="inline-flex">
          <Switch checked={!!p.sponsored} onChange={(v) => onSponsored(p, v)} aria-label={`${p.sponsored ? "Remove sponsorship from" : "Sponsor"} ${p.title}`} />
        </span>
      ),
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], []);

  const mobileCard = (p) => (
    <div className="flex items-center gap-3">
      <Thumb src={p.images?.[0]} size="h-16 w-16" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-body font-semibold text-ink">{p.title}</p>
        <p className="truncate text-caption text-ink-muted">{p.category || "—"} · /{p.handle}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <span className="text-body font-semibold tabular-nums text-ink">{formatMoney(p.price, p.currency)}</span>
          <StatusPill status={p.status} />
          {p.sponsored && <Pill tone="accent">Ad</Pill>}
          <span className="text-caption text-ink-muted">{p.stock === null ? "Untracked" : `${p.stock} in stock`}</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <PageHeader
        title="Products"
        description={caps.catalogEdit ? "Create and manage your catalogue." : `Read from ${info?.label || "your source"}. Edit products there and they appear here automatically.`}
        actions={<Button icon={caps.catalogEdit ? Plus : Lock} disabled={!caps.catalogEdit} disabledReason={`Products come from ${info?.label} — edit them there`} onClick={openNew}>Add product</Button>}
      />

      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
          <div className="max-w-md flex-1">
            <div className="flex h-11 items-center gap-2 rounded-pill border border-border bg-surface px-4 focus-within:border-ink focus-within:ring-2 focus-within:ring-ink/20">
              <MagnifyingGlass size={18} className="text-ink-muted" aria-hidden="true" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, handle, category…" aria-label="Search products" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-muted" />
              {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="text-ink-muted hover:text-ink"><X size={16} /></button>}
            </div>
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto" role="group" aria-label="Filter by status">
            {STATUSES.map((o) => <Chip key={o.v} label={o.l} selected={status === o.v} onClick={() => setStatus(o.v)} />)}
          </div>
        </div>

        {list.loading && !data ? (
          <TableSkeleton />
        ) : list.error && !data ? (
          <ErrorState error={list.error} onRetry={list.reload} title="Couldn't load products" />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Package}
            title={dq || status ? "No products match" : "No products yet"}
            description={dq || status ? "Try a different search or filter." : caps.catalogEdit ? "Add your first product to get started." : `Add rows to your ${info?.label || "source"} and they'll show up here.`}
            actionLabel={!dq && !status && caps.catalogEdit ? "Add product" : undefined}
            onAction={openNew}
          />
        ) : (
          <div className={list.loading ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={list.loading}>
            <DataTable columns={columns} rows={items} rowKey={(p) => p.id} mobileCard={mobileCard} onRowClick={(p) => setDrawer({ open: true, product: p, isNew: false })} />
            <Pagination page={data.page || page} limit={data.limit || LIMIT} total={data.total} onPage={setPage} />
          </div>
        )}
        {list.error && data && (
          <div className="border-t border-border p-3">
            <Notice tone="error" action={<Button size="sm" variant="secondary" onClick={list.reload}>Retry</Button>}>{list.error.message}</Notice>
          </div>
        )}
      </Card>

      <ProductDrawer
        open={drawer.open}
        product={drawer.product}
        isNew={drawer.isNew}
        onClose={close}
        onSaved={() => { close(); list.reload(); }}
        onDeleted={() => { close(); list.reload(); }}
        onStock={onStock}
        onSponsored={onSponsored}
      />
    </>
  );
}
