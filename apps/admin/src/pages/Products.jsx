import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Lock, MagnifyingGlass, Package, Plus, Sparkle, X } from "@phosphor-icons/react";
import { Button, Checkbox, Chip, EmptyState, Switch, toast } from "@looq-store/shared/ui";
import { formatMoney } from "@looq-store/shared";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { errMsg, fmtNum, useAsync, useDebounced } from "../lib/util";
import { Card, DataTable, ErrorState, MiniSelect, Notice, PageHeader, Pagination, Pill, StatusPill, TableSkeleton, Thumb } from "../components/common";
import ProductDrawer from "../components/ProductDrawer";
import { TONES, useAssistant, useAssistantApplier, useAssistantContext } from "../assistant";
import { productEditsReducers } from "../assistant/reducers";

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

  /* ---- bulk selection + Store AI edits (drafts only until "Save") ---- */
  const [selected, setSelected] = useState({}); // id -> product snapshot (survives paging)
  const [aiEdits, setAiEdits] = useState({}); // id -> partial product
  const [savingEdits, setSavingEdits] = useState(false);
  const selIds = Object.keys(selected);
  const allOnPage = items.length > 0 && items.every((p) => selected[p.id]);
  const toggleOne = useCallback((p, on) => setSelected((s) => { const n = { ...s }; if (on) n[p.id] = p; else delete n[p.id]; return n; }), []);
  const togglePage = (on) => setSelected((s) => { const n = { ...s }; items.forEach((p) => { if (on) n[p.id] = p; else delete n[p.id]; }); return n; });
  const known = useMemo(() => ({ ...Object.fromEntries(items.map((p) => [p.id, p])), ...selected }), [items, selected]);
  const editCount = Object.keys(aiEdits).length;

  // Ask AI: sees the selected products (or the current search), and its copy proposals are STAGED here until "Save N".
  const ai = useAssistant();
  const summary = (p) => ({ id: p.id, title: p.title, shortDescription: p.shortDescription, description: p.description, brand: p.brand, category: p.categoryPath?.length ? p.categoryPath.join(" > ") : p.category, tags: p.tags, seoTitle: p.seoTitle, seoDescription: p.seoDescription });
  useAssistantContext({
    entityType: "product",
    label: selIds.length ? `${selIds.length} selected` : undefined,
    entity: selIds.length ? { selected: selIds.slice(0, 20).map((id) => summary(selected[id])) } : { search: dq || undefined, status: status || undefined, shown: items.slice(0, 8).map((p) => ({ id: p.id, title: p.title })) },
    draft: selIds.length ? { edits: aiEdits } : undefined,
    readOnly: !!selIds.length && !caps.catalogEdit,
    readOnlyReason: `Products come from ${info?.label || "your source"} — edit them there. Copy the suggestions instead.`,
  }, 5);
  const lookup = useCallback((id) => known[id], [known]);
  const reducers = useMemo(() => productEditsReducers(lookup), [lookup]);
  useAssistantApplier("product", caps.catalogEdit ? { draft: aiEdits, setDraft: setAiEdits, reducers, peek: (op) => known[op.productId] } : null, 5);
  const betterText = () => ai.ask(`Write better titles, descriptions and SEO text for the ${selIds.length} selected product${selIds.length === 1 ? "" : "s"}. Use set_product_copy for each product id.`, { tone: ai.tone });

  const saveEdits = async () => {
    setSavingEdits(true);
    let ok = 0; const failed = [];
    for (const [id, e] of Object.entries(aiEdits)) {
      try { await api.updateProduct(id, { ...known[id], ...e }); ok += 1; setAiEdits((cur) => { const n = { ...cur }; delete n[id]; return n; }); }
      catch (err) { failed.push(`${known[id]?.title || id}: ${errMsg(err)}`); }
    }
    setSavingEdits(false);
    if (ok) { toast.success(`Saved ${ok} product${ok === 1 ? "" : "s"}`); list.reload(); }
    if (failed.length) toast.error(failed.slice(0, 2).join(" · ") + (failed.length > 2 ? ` · +${failed.length - 2} more` : ""));
  };

  const openNew = useCallback(() => setDrawer({ open: true, product: null, isNew: true }), []);
  useEffect(() => {
    if (params.get("new") === "1") {
      params.delete("new");
      setParams(params, { replace: true });
      if (caps.catalogEdit) openNew();
    }
  }, [params, setParams, caps.catalogEdit, openNew]);

  const close = () => setDrawer((d) => ({ ...d, open: false }));

  // Back from Google's consent screen, started from a product's photos: say how it went and reopen that product.
  useEffect(() => {
    const google = params.get("google");
    const handle = params.get("photos");
    if (!handle) return;
    ["google", "reason", "photos"].forEach((k) => params.delete(k));
    setParams(params, { replace: true });
    if (google === "connected") toast.success("Google connected. You can add photos now.");
    else if (google === "error") toast.error("Google wasn't connected. Try again and accept every permission shown.");
    api.products({ q: handle.replace(/-/g, " "), limit: 60 })
      .then((r) => {
        const product = r?.items?.find((p) => p.handle === handle);
        if (product) setDrawer({ open: true, product, isNew: false });
      })
      .catch(() => {});
  }, [params, setParams]);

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
    {
      key: "sel", className: "w-10",
      header: <Checkbox checked={allOnPage} indeterminate={!allOnPage && items.some((p) => selected[p.id])} onChange={togglePage} aria-label="Select all products on this page" />,
      render: (p) => <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} className="inline-flex"><Checkbox checked={!!selected[p.id]} onChange={(on) => toggleOne(p, on)} aria-label={`Select ${p.title}`} /></span>,
    },
    { key: "img", header: "", className: "w-16", render: (p) => <Thumb src={p.images?.[0]} /> },
    { key: "title", header: "Product", render: (p) => (<div className="min-w-0 max-w-[280px]"><p className="truncate font-semibold">{aiEdits[p.id]?.title || p.title}{aiEdits[p.id] && <Pill tone="accent" className="ml-2 align-middle">AI edit</Pill>}</p><p className="truncate text-caption text-ink-muted">/{p.handle}</p></div>) },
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
  ], [selected, allOnPage, items, aiEdits]);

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

      {editCount > 0 && (
        <Notice tone="info" title={`AI edited ${editCount} product${editCount === 1 ? "" : "s"} in a draft`} className="mb-4"
          action={<div className="flex shrink-0 gap-2"><Button size="sm" variant="ghost" disabled={savingEdits} onClick={() => setAiEdits({})}>Discard</Button><Button size="sm" loading={savingEdits} onClick={saveEdits}>Save {editCount}</Button></div>}>
          Nothing is saved until you press Save.
        </Notice>
      )}

      <Card bodyClassName="p-0">
        {selIds.length > 0 && (
          <div className="flex items-center justify-between gap-3 border-b border-border bg-tile/60 px-4 py-2 text-label" role="status">
            <span><strong>{selIds.length}</strong> selected</span>
            <div className="flex flex-wrap items-center gap-2">
              <MiniSelect aria-label="Tone for the rewrite" value={ai.tone} onChange={ai.setTone} options={TONES} className="!w-auto" />
              <Button size="sm" icon={Sparkle} disabled={ai.busy || ai.aiOff} onClick={betterText}>Better text</Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected({})}>Clear</Button>
            </div>
          </div>
        )}
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
          <div className="max-w-md flex-1">
            <div className="flex h-11 items-center gap-2 rounded-pill border border-border bg-surface px-4 focus-within:border-ink focus-within:ring-2 focus-within:ring-ink/20">
              <MagnifyingGlass size={18} className="text-ink-muted" aria-hidden="true" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or category…" aria-label="Search products" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-muted" />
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
        onPhotos={list.reload}
      />
    </>
  );
}
