import { useEffect, useState } from "react";
import { CaretRight, PencilSimple, Plus, Star, Trash, X } from "@phosphor-icons/react";
import { Button, Dialog, Input, Select, Switch, Textarea, toast } from "@looq-store/shared/ui";
import { slugify } from "@looq-store/shared";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { errMsg } from "../lib/util";
import { useAssistantApplier, useAssistantContext } from "../assistant";
import { productFormReducers } from "../assistant/reducers";
import { Drawer, MiniInput, Notice, Pill, Segmented, StatusPill, Thumb } from "./common";
import ProductPhotos from "./ProductPhotos";

const STATUS_OPTS = [
  { value: "active", label: "Active" },
  { value: "draft", label: "Draft" },
  { value: "archived", label: "Archived" },
];

/* ---------- form <-> product conversion ---------- */
const uid = () => `v_${Math.random().toString(36).slice(2, 9)}`;
const blankVariant = () => ({ id: uid(), sku: "", label: "", options: {}, price: "", compareAtPrice: "", stock: "", weightGrams: "", image: "" });
const numStr = (v) => (v === undefined || v === null ? "" : String(v));

function toForm(p, currency) {
  if (!p) {
    return {
      id: undefined, handle: "", title: "", shortDescription: "", description: "", brand: "", category: "", subCategory: "", productType: "", gender: "",
      tagsText: "", status: "draft", images: [], options: [], variants: [blankVariant()], currency,
      material: "", care: "", seoTitle: "", seoDescription: "", attrs: [], isFeatured: false,
      keep: {},
    };
  }
  return {
    id: p.id, handle: p.handle || "", title: p.title || "", shortDescription: p.shortDescription || "", description: p.description || "", brand: p.brand || "",
    category: p.category || "", subCategory: p.subCategory || "", productType: p.productType || "", gender: p.gender || "",
    tagsText: (p.tags || []).join(", "), status: p.status || "active", images: [...(p.images || [])],
    options: (p.options || []).map((o) => ({ name: o.name, valuesText: (o.values || []).join(", ") })),
    variants: (p.variants || []).map((v) => ({
      id: v.id, sku: v.sku || "", label: v.label || "", options: { ...(v.options || {}) }, price: numStr(v.price),
      compareAtPrice: numStr(v.compareAtPrice), stock: numStr(v.stock), weightGrams: numStr(v.weightGrams), image: v.image || "",
    })),
    currency: p.currency || currency, material: p.material || "", care: p.care || "", seoTitle: p.seoTitle || "", seoDescription: p.seoDescription || "",
    attrs: Object.entries(p.attributes || {}).map(([k, v]) => ({ k, v })), isFeatured: !!p.isFeatured,
    // fields this form doesn't edit are carried through so saving never drops them
    keep: { categoryPath: p.categoryPath, categoryHandle: p.categoryHandle, collections: p.collections, rating: p.rating, ratingCount: p.ratingCount, popularity: p.popularity, sponsored: p.sponsored },
  };
}

const num = (s) => (s === "" || s === null || s === undefined || Number.isNaN(Number(s)) ? undefined : Number(s));

function validate(f) {
  const e = {};
  if (!f.title.trim()) e.title = "Give the product a title";
  if (!f.category.trim()) e.category = "Choose a category";
  if (!f.variants.length) e.variants = "Add at least one variant";
  f.variants.forEach((v, i) => {
    if (num(v.price) === undefined || num(v.price) < 0) e[`v${i}.price`] = "Price needed";
    if (v.stock !== "" && (num(v.stock) === undefined || num(v.stock) < 0)) e[`v${i}.stock`] = "Invalid";
  });
  return e;
}

function toPayload(f) {
  const optionNames = f.options.map((o) => o.name.trim()).filter(Boolean);
  const variants = f.variants.map((v) => {
    const opts = {};
    optionNames.forEach((n) => { if (v.options[n]) opts[n] = v.options[n].trim(); });
    const label = v.label.trim() || Object.values(opts).join(" / ") || "One size";
    const out = { id: v.id, label, options: opts, price: num(v.price) ?? 0, stock: num(v.stock) ?? null };
    if (v.sku.trim()) out.sku = v.sku.trim();
    if (num(v.compareAtPrice) !== undefined) out.compareAtPrice = num(v.compareAtPrice);
    if (num(v.weightGrams) !== undefined) out.weightGrams = num(v.weightGrams);
    if (v.image.trim()) out.image = v.image.trim();
    return out;
  });
  const cheapest = variants.reduce((a, b) => (b.price < a.price ? b : a), variants[0] || { price: 0 });
  const tracked = variants.every((v) => v.stock !== null);
  const attributes = {};
  f.attrs.forEach(({ k, v }) => { if (k.trim()) attributes[k.trim()] = v.trim(); });
  const payload = {
    title: f.title.trim(), handle: f.handle.trim() || slugify(f.title), shortDescription: f.shortDescription.trim(), description: f.description, brand: f.brand.trim(),
    category: f.category.trim(), subCategory: f.subCategory.trim(), productType: f.productType.trim(), gender: f.gender.trim(),
    tags: f.tagsText.split(",").map((t) => t.trim()).filter(Boolean), status: f.status, images: f.images.map((i) => i.trim()).filter(Boolean),
    options: f.options.filter((o) => o.name.trim()).map((o) => ({ name: o.name.trim(), values: o.valuesText.split(",").map((x) => x.trim()).filter(Boolean) })),
    variants, currency: f.currency, price: cheapest.price, compareAtPrice: cheapest.compareAtPrice,
    stock: tracked ? variants.reduce((n, v) => n + (v.stock || 0), 0) : null,
    material: f.material, care: f.care, seoTitle: f.seoTitle, seoDescription: f.seoDescription, attributes, isFeatured: f.isFeatured,
  };
  Object.entries(f.keep || {}).forEach(([k, v]) => { if (v !== undefined) payload[k] = v; });
  if (f.id) payload.id = f.id;
  return payload;
}

/* ---------- small pieces ---------- */
function Section({ title, children, hint }) {
  return (
    <section className="rounded-card border border-border p-4">
      <h3 className="text-caption font-semibold uppercase tracking-wide text-ink-muted">{title}</h3>
      {hint && <p className="mt-0.5 text-caption text-ink-muted">{hint}</p>}
      <div className="mt-3 flex flex-col gap-4">{children}</div>
    </section>
  );
}

function StockDialog({ open, onClose, variant, onApply }) {
  const [mode, setMode] = useState("add");
  const [amount, setAmount] = useState("1");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setMode("add"); setAmount("1"); } }, [open]);
  const n = Number(amount);
  const valid = amount !== "" && Number.isInteger(n) && n >= 0;
  const current = variant?.stock === "" ? null : variant?.stock === undefined ? null : Number(variant.stock);
  const next = !valid ? null : mode === "set" ? n : mode === "add" ? (current ?? 0) + n : (current ?? 0) - n;
  const negative = next !== null && next < 0;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="sm"
      title="Adjust stock"
      description={variant ? `${variant.label || "Variant"}${variant.sku ? ` · ${variant.sku}` : ""}` : ""}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button
            loading={busy}
            disabled={!valid || negative}
            onClick={async () => {
              setBusy(true);
              try { await onApply(mode === "set" ? { stock: n } : { delta: mode === "add" ? n : -n }); onClose(); }
              catch (e) { toast.error(errMsg(e)); }
              finally { setBusy(false); }
            }}
          >
            Apply
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Segmented label="Adjustment" value={mode} onChange={setMode} options={[{ value: "add", label: "Add (+)" }, { value: "remove", label: "Remove (−)" }, { value: "set", label: "Set to" }]} />
        <Input
          label={mode === "set" ? "New stock level" : "Units"}
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          data-autofocus
          error={negative ? "Stock can't go below zero" : !valid ? "Enter a whole number" : undefined}
        />
        <p className="text-label text-ink-muted">
          Now <span className="font-semibold text-ink">{current ?? "untracked"}</span>
          {next !== null && !negative && <> → <span className="font-semibold text-ink">{next}</span></>}
        </p>
      </div>
    </Dialog>
  );
}

/** Read-only facts that come from the source: category path, rating, collections. */
function CatalogFacts({ product }) {
  const path = product.categoryPath?.length ? product.categoryPath : product.category ? [product.category] : [];
  const hasRating = typeof product.rating === "number" && product.rating > 0;
  const collections = product.collections || [];
  if (!path.length && !hasRating && !collections.length) return null;
  return (
    <div className="flex flex-col gap-2.5 rounded-card bg-tile/60 p-3.5">
      {path.length > 0 && (
        <nav aria-label="Category path" className="flex flex-wrap items-center gap-1 text-label text-ink">
          {path.map((c, i) => (
            <span key={`${c}-${i}`} className="inline-flex items-center gap-1">
              {i > 0 && <CaretRight size={12} className="text-ink-muted" aria-hidden="true" />}
              <span className={i === path.length - 1 ? "font-semibold" : "text-ink-muted"}>{c}</span>
            </span>
          ))}
        </nav>
      )}
      {(hasRating || collections.length > 0) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {hasRating && (
            <span className="inline-flex items-center gap-1 text-label text-ink" aria-label={`Rated ${product.rating} out of 5${product.ratingCount ? ` from ${product.ratingCount} ratings` : ""}`}>
              <Star size={15} weight="fill" className="text-warning" aria-hidden="true" />
              <span className="font-semibold tabular-nums">{Number(product.rating).toFixed(1)}</span>
              {product.ratingCount ? <span className="text-ink-muted">({product.ratingCount})</span> : null}
            </span>
          )}
          {collections.length > 0 && (
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="text-caption text-ink-muted">Collections</span>
              {collections.map((c) => <Pill key={c}>{c}</Pill>)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export default function ProductDrawer({ open, product, isNew, onClose, onSaved, onDeleted, onStock, onSponsored, onPhotos }) {
  const { info } = useAdmin();
  const caps = info?.capabilities || {};
  const ro = !caps.catalogEdit;
  const [f, setF] = useState(() => toForm(product, info?.currency));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [stockFor, setStockFor] = useState(null);

  useEffect(() => {
    if (open) { setF(toForm(isNew ? null : product, info?.currency)); setErrors({}); }
  }, [open, product, isNew, info?.currency]);

  // Ask AI: what it can see while this drawer is open, and how product-copy proposals land in this form (not saved until you press Save)
  useAssistantContext(open ? {
    entityType: "product",
    label: f.title || (isNew ? "New product" : undefined),
    entity: product ? { id: product.id, handle: product.handle, category: product.categoryPath?.length ? product.categoryPath.join(" > ") : product.category, brand: product.brand, price: product.price, currency: product.currency, status: product.status } : { isNew: true },
    draft: { title: f.title, shortDescription: f.shortDescription, description: f.description, brand: f.brand, category: f.category, tags: f.tagsText.split(",").map((t) => t.trim()).filter(Boolean), seoTitle: f.seoTitle, seoDescription: f.seoDescription, material: f.material, care: f.care },
    readOnly: ro,
    readOnlyReason: `Products come from ${info?.label || "your source"} — edit them there. Copy the suggestion instead.`,
  } : null, 10);
  useAssistantApplier("product", open && !ro ? {
    draft: f, setDraft: setF, reducers: productFormReducers,
    peek: () => ({ title: f.title, shortDescription: f.shortDescription, description: f.description, seoTitle: f.seoTitle, seoDescription: f.seoDescription, tags: f.tagsText }),
  } : null, 10);

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));
  const setVariant = (i, patch) => setF((s) => ({ ...s, variants: s.variants.map((v, n) => (n === i ? { ...v, ...patch } : v)) }));
  const setOption = (i, patch) => setF((s) => {
    const old = s.options[i];
    const options = s.options.map((o, n) => (n === i ? { ...o, ...patch } : o));
    let variants = s.variants;
    if (patch.name !== undefined && old.name && old.name !== patch.name) {
      variants = variants.map((v) => {
        const o = { ...v.options };
        if (old.name in o) { o[patch.name] = o[old.name]; delete o[old.name]; }
        return { ...v, options: o };
      });
    }
    return { ...s, options, variants };
  });

  const save = async () => {
    const e = validate(f);
    setErrors(e);
    if (Object.keys(e).length) { toast.error("Please fix the highlighted fields."); return; }
    setBusy(true);
    try {
      const payload = toPayload(f);
      const saved = isNew ? await api.createProduct(payload) : await api.updateProduct(product.id, payload);
      toast.success(isNew ? "Product created" : "Product saved");
      onSaved(saved && saved.id ? saved : { ...payload, id: product?.id });
    } catch (err) {
      toast.error(errMsg(err));
    } finally { setBusy(false); }
  };

  const del = async () => {
    setBusy(true);
    try { await api.deleteProduct(product.id); toast.success("Product deleted"); setConfirmDel(false); onDeleted(product); }
    catch (err) { toast.error(errMsg(err)); }
    finally { setBusy(false); }
  };

  const optionNames = f.options.map((o) => o.name.trim()).filter(Boolean);
  const canAdjust = !caps.catalogEdit && caps.write && !isNew;

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        title={isNew ? "New product" : f.title || "Product"}
        subtitle={isNew ? "Add a product to your catalogue" : <span className="flex flex-wrap items-center gap-2"><StatusPill status={product?.status || "active"} /><span>/{f.handle}</span></span>}
        footer={
          ro ? (
            <div className="flex justify-end"><Button variant="secondary" onClick={onClose}>Close</Button></div>
          ) : (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              {!isNew && <Button variant="ghost" icon={Trash} className="text-danger sm:mr-auto" onClick={() => setConfirmDel(true)}>Delete</Button>}
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button loading={busy} onClick={save}>{isNew ? "Create product" : "Save changes"}</Button>
            </div>
          )
        }
      >
        <div className="flex flex-col gap-4">
          {ro && (
            <Notice tone="info" title={`Products come from ${info?.label || "your source"} — edit them there`}>
              Changes appear here automatically. You can add photos here{caps.write ? " and adjust stock per variant" : ""}.
            </Notice>
          )}

          {!isNew && product && (
            <Section title="Photos" hint="Added here, kept in your Google Drive. Your sheet is not changed.">
              <ProductPhotos key={product.id} product={product} onChanged={onPhotos} />
            </Section>
          )}

          <Section title="Basics">
            <Input label="Title" value={f.title} onChange={set("title")} readOnly={ro} error={errors.title} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Web address name" hint="Used in the product's link, like yourstore/p/blue-kurta. Letters, numbers and dashes only; must be different for every product." value={f.handle} onChange={set("handle")} readOnly={ro} placeholder={slugify(f.title) || "auto"} />
              <div className="flex flex-col gap-1.5">
                <span className="text-label text-ink">Status</span>
                <Select value={f.status} onChange={set("status")} options={STATUS_OPTS} disabled={ro} label="Status" />
              </div>
            </div>
            <Input label="Short description" hint="One line shown near the price" value={f.shortDescription} onChange={set("shortDescription")} readOnly={ro} maxLength={400} />
            <Textarea label="Description" value={f.description} onChange={set("description")} readOnly={ro} rows={4} />
            <Switch label="Featured" description="Show in featured sorting & hero rails" checked={f.isFeatured} onChange={(v) => setF((s) => ({ ...s, isFeatured: v }))} disabled={ro} />
          </Section>

          {!isNew && product && (
            <Section title="Promotion">
              <Switch
                label="Sponsored"
                description="Sponsored products appear with an Ad label in grids and the sponsored rail"
                checked={!!product.sponsored}
                onChange={(v) => onSponsored?.(product, v)}
              />
              <p className="-mt-2 text-caption text-ink-muted">Stored by the store server, so this works with every data source — even read-only ones.</p>
            </Section>
          )}

          <Section title="Organisation">
            {!isNew && product && <CatalogFacts product={product} />}
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Category" value={f.category} onChange={set("category")} readOnly={ro} error={errors.category} />
              <Input label="Sub-category" value={f.subCategory} onChange={set("subCategory")} readOnly={ro} />
              <Input label="Product type" value={f.productType} onChange={set("productType")} readOnly={ro} />
              <Input label="Gender" value={f.gender} onChange={set("gender")} readOnly={ro} />
              <Input label="Brand" value={f.brand} onChange={set("brand")} readOnly={ro} />
              <Input label="Tags" hint="Comma separated" value={f.tagsText} onChange={set("tagsText")} readOnly={ro} />
            </div>
          </Section>

          {!ro && (
          <Section title="Image links">
            <div className="flex flex-col gap-2">
              {f.images.length === 0 && <p className="text-body text-ink-muted">No images.</p>}
              {f.images.map((url, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Thumb src={url} size="h-10 w-10" />
                  <MiniInput aria-label={`Image ${i + 1} URL`} value={url} readOnly={ro} onChange={(e) => setF((s) => ({ ...s, images: s.images.map((x, n) => (n === i ? e.target.value : x)) }))} />
                  {!ro && <Button size="sm" variant="ghost" aria-label="Remove image" icon={X} onClick={() => setF((s) => ({ ...s, images: s.images.filter((_, n) => n !== i) }))} />}
                </div>
              ))}
              {!ro && <Button size="sm" variant="secondary" icon={Plus} className="self-start" onClick={() => setF((s) => ({ ...s, images: [...s.images, ""] }))}>Add image URL</Button>}
            </div>
          </Section>
          )}

          <Section title="Options" hint="e.g. Size → S, M, L · Colour → Black, White">
            {f.options.length === 0 && <p className="text-body text-ink-muted">No options (single-variant product).</p>}
            {f.options.map((o, i) => (
              <div key={i} className="grid grid-cols-[1fr_auto] items-center gap-2 sm:grid-cols-[180px_1fr_auto]">
                <MiniInput aria-label="Option name" placeholder="Size" value={o.name} readOnly={ro} onChange={(e) => setOption(i, { name: e.target.value })} />
                <MiniInput aria-label="Option values" className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto" placeholder="S, M, L" value={o.valuesText} readOnly={ro} onChange={(e) => setOption(i, { valuesText: e.target.value })} />
                {!ro && <Button size="sm" variant="ghost" aria-label="Remove option" icon={X} onClick={() => setF((s) => ({ ...s, options: s.options.filter((_, n) => n !== i) }))} />}
              </div>
            ))}
            {!ro && <Button size="sm" variant="secondary" icon={Plus} className="self-start" onClick={() => setF((s) => ({ ...s, options: [...s.options, { name: "", valuesText: "" }] }))}>Add option</Button>}
          </Section>

          <Section title={`Variants (${f.variants.length})`}>
            {errors.variants && <p role="alert" className="text-caption text-danger">{errors.variants}</p>}
            <div className="hidden grid-cols-[1fr_1.6fr_84px_84px_104px_32px] gap-2 px-1 text-caption font-medium text-ink-muted md:grid">
              <span>SKU</span><span>Options</span><span>Price</span><span>Compare-at</span><span>Stock</span><span />
            </div>
            <ul className="flex flex-col gap-3 md:gap-2">
              {f.variants.map((v, i) => (
                <li key={v.id || i} className="grid grid-cols-2 gap-2 rounded-tile bg-tile/50 p-2.5 md:grid-cols-[1fr_1.6fr_84px_84px_104px_32px] md:items-start md:bg-transparent md:p-0">
                  <div className="flex flex-col gap-1">
                    <span className="text-caption text-ink-muted md:hidden">SKU</span>
                    <MiniInput value={v.sku} readOnly={ro} onChange={(e) => setVariant(i, { sku: e.target.value })} placeholder="Stock code (SKU)" aria-label="Stock code (SKU)" />
                  </div>
                  <div className="order-last col-span-2 flex flex-col gap-1 md:order-none md:col-span-1">
                    <span className="text-caption text-ink-muted md:hidden">Options</span>
                    {optionNames.length === 0 ? (
                      <MiniInput value={v.label} readOnly={ro} onChange={(e) => setVariant(i, { label: e.target.value })} placeholder="Option name (e.g. One size)" aria-label="Option name" />
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {optionNames.map((n) => (
                          <MiniInput
                            key={n}
                            className="min-w-[5.5rem] flex-1"
                            value={v.options[n] || ""}
                            readOnly={ro}
                            placeholder={n}
                            aria-label={`${n} value`}
                            onChange={(e) => setVariant(i, { options: { ...v.options, [n]: e.target.value } })}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-caption text-ink-muted md:hidden">Price</span>
                    <MiniInput type="number" min="0" step="any" value={v.price} readOnly={ro} onChange={(e) => setVariant(i, { price: e.target.value })} aria-label="Price" className={errors[`v${i}.price`] ? "border-danger" : ""} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-caption text-ink-muted md:hidden">Compare-at</span>
                    <MiniInput type="number" min="0" step="any" value={v.compareAtPrice} readOnly={ro} onChange={(e) => setVariant(i, { compareAtPrice: e.target.value })} aria-label="Compare-at price" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-caption text-ink-muted md:hidden">Stock</span>
                    {canAdjust ? (
                      <div className="flex h-9 items-center gap-1.5">
                        <span className="min-w-6 text-body font-semibold tabular-nums">{v.stock === "" ? "∞" : v.stock}</span>
                        <Button size="sm" variant="secondary" icon={PencilSimple} onClick={() => setStockFor(v)}>Adjust</Button>
                      </div>
                    ) : (
                      <MiniInput type="number" min="0" step="1" value={v.stock} readOnly={ro} placeholder={ro ? "∞" : "untracked"} onChange={(e) => setVariant(i, { stock: e.target.value })} aria-label="Stock" className={errors[`v${i}.stock`] ? "border-danger" : ""} />
                    )}
                  </div>
                  {!ro ? (
                    <Button size="sm" variant="ghost" aria-label="Remove variant" icon={X} disabled={f.variants.length <= 1} onClick={() => setF((s) => ({ ...s, variants: s.variants.filter((_, n) => n !== i) }))} />
                  ) : <span />}
                </li>
              ))}
            </ul>
            {!ro && <Button size="sm" variant="secondary" icon={Plus} className="self-start" onClick={() => setF((s) => ({ ...s, variants: [...s.variants, blankVariant()] }))}>Add variant</Button>}
          </Section>

          <Section title="Attributes" hint="Category-specific details, e.g. Fit → Slim">
            {f.attrs.length === 0 && <p className="text-body text-ink-muted">No attributes.</p>}
            {f.attrs.map((a, i) => (
              <div key={i} className="flex items-center gap-2">
                <MiniInput aria-label="Attribute name" placeholder="Fit" value={a.k} readOnly={ro} onChange={(e) => setF((s) => ({ ...s, attrs: s.attrs.map((x, n) => (n === i ? { ...x, k: e.target.value } : x)) }))} />
                <MiniInput aria-label="Attribute value" placeholder="Slim" value={a.v} readOnly={ro} onChange={(e) => setF((s) => ({ ...s, attrs: s.attrs.map((x, n) => (n === i ? { ...x, v: e.target.value } : x)) }))} />
                {!ro && <Button size="sm" variant="ghost" aria-label="Remove attribute" icon={X} onClick={() => setF((s) => ({ ...s, attrs: s.attrs.filter((_, n) => n !== i) }))} />}
              </div>
            ))}
            {!ro && <Button size="sm" variant="secondary" icon={Plus} className="self-start" onClick={() => setF((s) => ({ ...s, attrs: [...s.attrs, { k: "", v: "" }] }))}>Add attribute</Button>}
          </Section>

          <Section title="Details & Google search">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Material" value={f.material} onChange={set("material")} readOnly={ro} />
              <Input label="Care" value={f.care} onChange={set("care")} readOnly={ro} />
              <Input label="Title on Google" hint="Leave empty to use the product name." value={f.seoTitle} onChange={set("seoTitle")} readOnly={ro} />
              <Input label="Description on Google" hint="One or two sentences shown under the title in search results." value={f.seoDescription} onChange={set("seoDescription")} readOnly={ro} />
            </div>
          </Section>
        </div>
      </Drawer>

      <Dialog
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        size="sm"
        title="Delete this product?"
        description="This can't be undone."
        footer={<><Button variant="ghost" onClick={() => setConfirmDel(false)}>Keep it</Button><Button variant="danger" loading={busy} onClick={del}>Delete</Button></>}
      >
        <p className="text-body text-ink">“{product?.title}” will be removed from your catalogue.</p>
      </Dialog>

      <StockDialog
        open={!!stockFor}
        onClose={() => setStockFor(null)}
        variant={stockFor}
        onApply={async (change) => { await onStock(product, stockFor, change); toast.success("Stock updated"); }}
      />
    </>
  );
}
