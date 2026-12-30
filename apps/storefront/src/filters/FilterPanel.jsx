import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { useSWR } from "../lib/swr";
import { CLEAR_PATCH, activeFilterCount, paramsFromFilters, queryKey, toApiQuery } from "../lib/filters";
import { useStore } from "../store/StoreProvider";
import useDebounced from "../hooks/useDebounced";
import FilterGroup from "./FilterGroup";
import { CheckList, ChipGrid, SingleList, Swatches } from "./Lists";
import PriceRange, { PriceBoxes } from "./PriceRange";
import CategoryFacet from "./CategoryFacet";

const hasValues = (a) => Array.isArray(a) && a.length > 0;
const cnt = (a) => (Array.isArray(a) ? a.length : 0);
const fmt = (n) => n.toLocaleString();

/** The facet groups themselves. Groups the backend can't serve (no facets for that field) simply don't render. */
function Groups({ filters: f, facets, onChange, money, categoryInfo, categoryHref, onNavigate, loading }) {
  const attrNames = useMemo(() => Object.keys(facets?.attributes || {}).filter((k) => hasValues(facets.attributes[k]) || cnt(f.attrs[k])).sort((a, b) => a.localeCompare(b)), [facets, f.attrs]);
  const setAttr = (name, vals) => onChange({ attrs: { ...f.attrs, [name]: vals } });

  if (!facets) {
    return (
      <div className="space-y-5" aria-busy={loading || undefined}>
        <FilterGroup id="price" title="Price"><PriceBoxes min={f.minPrice} max={f.maxPrice} onChange={onChange} /></FilterGroup>
        <FilterGroup id="stock" title="Availability">
          <label className="flex min-h-9 max-lg:min-h-11 cursor-pointer items-center gap-2.5 px-1 text-body text-ink">
            <input type="checkbox" checked={f.inStock} onChange={(e) => onChange({ inStock: e.target.checked })} style={{ accentColor: "var(--ls-ink)" }} className="h-4 w-4" /> In stock only
          </label>
        </FilterGroup>
        {loading && <p className="text-caption text-ink-muted" role="status">Loading filters…</p>}
      </div>
    );
  }

  const cats = facets.categories || [];
  // Sub-categories only: the parent path is already in the menu and the breadcrumb.
  const showCats = cats.length > 0;
  const price = facets.price;
  const rating = (facets.rating || []).filter((r) => r.min > 0);
  const discount = (facets.discount || []).filter((d) => d.min > 0);
  const avail = facets.availability;

  return (
    <div>
      {showCats && (
        <FilterGroup id="category" title="Categories">
          <CategoryFacet items={cats} breadcrumb={categoryInfo?.breadcrumb || []} current={f.category} currentName={categoryInfo?.category?.name || f.category.split("/").pop()} href={categoryHref} onNavigate={onNavigate} />
        </FilterGroup>
      )}
      {price && price.max > price.min && (
        <FilterGroup id="price" title="Price" badge={f.minPrice !== undefined || f.maxPrice !== undefined ? 1 : 0}>
          <PriceRange bounds={price} min={f.minPrice} max={f.maxPrice} buckets={price.buckets} onChange={onChange} money={money} />
        </FilterGroup>
      )}
      {(hasValues(facets.brands) || cnt(f.brand) > 0) && (
        <FilterGroup id="brand" title="Brand" badge={cnt(f.brand)}>
          <CheckList name="Brand" options={facets.brands || []} selected={f.brand} onChange={(v) => onChange({ brand: v })} />
        </FilterGroup>
      )}
      {discount.length > 0 && (
        <FilterGroup id="discount" title="Discount" badge={f.minDiscount !== undefined ? 1 : 0} defaultOpen={false}>
          <SingleList name="Discount" value={f.minDiscount} onChange={(v) => onChange({ minDiscount: v })} options={discount.map((d) => ({ value: d.min, label: `${d.min}% or more`, count: d.count }))} />
        </FilterGroup>
      )}
      {rating.length > 0 && (
        <FilterGroup id="rating" title="Rating" badge={f.minRating !== undefined ? 1 : 0} defaultOpen={false}>
          <SingleList name="Rating" value={f.minRating} onChange={(v) => onChange({ minRating: v })} options={rating.map((r) => ({ value: r.min, label: `${r.min}★ & up`, count: r.count }))} />
        </FilterGroup>
      )}
      {avail && (avail.outOfStock > 0 || f.inStock) && (
        <FilterGroup id="stock" title="Availability" badge={f.inStock ? 1 : 0}>
          <label className="flex min-h-9 max-lg:min-h-11 cursor-pointer items-center gap-2.5 rounded-[6px] px-1 text-body text-ink hover:bg-tile">
            <input type="checkbox" checked={f.inStock} onChange={(e) => onChange({ inStock: e.target.checked })} style={{ accentColor: "var(--ls-ink)" }} className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1">In stock only</span>
            <span className="shrink-0 text-caption tabular-nums text-ink-muted">{avail.inStock}</span>
          </label>
        </FilterGroup>
      )}
      {(hasValues(facets.colors) || cnt(f.color) > 0) && (
        <FilterGroup id="color" title="Colour" badge={cnt(f.color)}>
          <Swatches name="Colour" options={facets.colors || []} selected={f.color} onChange={(v) => onChange({ color: v })} />
        </FilterGroup>
      )}
      {(hasValues(facets.sizes) || cnt(f.size) > 0) && (
        <FilterGroup id="size" title="Size" badge={cnt(f.size)}>
          <ChipGrid name="Size" options={facets.sizes || []} selected={f.size} onChange={(v) => onChange({ size: v })} />
        </FilterGroup>
      )}
      {(hasValues(facets.tags) || cnt(f.tag) > 0) && (
        <FilterGroup id="tag" title="Tags" badge={cnt(f.tag)} defaultOpen={false}>
          <CheckList name="Tags" options={facets.tags || []} selected={f.tag} onChange={(v) => onChange({ tag: v })} />
        </FilterGroup>
      )}
      {attrNames.map((name) => (
        <FilterGroup key={name} id={`attr:${name}`} title={name} badge={cnt(f.attrs[name])} defaultOpen={false}>
          <CheckList name={name} options={facets.attributes[name] || []} selected={f.attrs[name] || []} onChange={(v) => setAttr(name, v)} />
        </FilterGroup>
      ))}
    </div>
  );
}

/**
 * THE filter component (desktop sidebar and phone sheet render this same thing, so they can never drift apart).
 * Everything the shopper ticks lives in a local DRAFT; nothing reaches the URL/results until they press Apply.
 * Multi-select works across every group (brand A + brand B + a price range, ...).
 *
 *   layout="sidebar": sticky bar with [Clear] [Apply filters]
 *   layout="sheet"  : sticky bar with [Cancel] [Apply (N results)]  (Cancel closes without applying)
 */
function FilterPanel({ layout = "sidebar", filters, facets: baseFacets, total, loading, money, categoryInfo, categoryHref, onApply, onContinue, onNavigate }) {
  const { caps } = useStore();
  const [draft, setDraft] = useState(filters);
  const appliedKey = paramsFromFilters(filters).toString();
  const draftKey = paramsFromFilters(draft).toString();
  const dirty = draftKey !== appliedKey;
  const sync = useRef(appliedKey);
  // the applied filters changed from outside (chip removed, category link, back button): start the draft over from them
  useEffect(() => {
    if (sync.current !== appliedKey) { sync.current = appliedKey; setDraft(filters); }
  }, [appliedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const onChange = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const n = activeFilterCount(draft);

  // live "N results" for the draft (debounced, only while it differs from what's applied)
  const live = caps?.facets !== false && dirty;
  const query = toApiQuery(draft, { limit: 1, facets: 1 });
  const key = useDebounced(live ? `filters:count:${queryKey(query)}` : "", 300);
  const { data, loading: counting, error } = useSWR(key || null, () => api.products(query), { ttl: 20000, enabled: !!key });
  const stale = live && key !== `filters:count:${queryKey(query)}`;
  const count = live ? (stale ? undefined : data?.total) : total;
  const facets = (live && data?.facets) || baseFacets;

  const label = layout === "sheet" ? "Apply" : "Apply filters";
  const results = error || count === undefined ? "" : ` (${fmt(count)} ${count === 1 ? "result" : "results"})`;
  const none = live && !stale && !counting && !error && count === 0;
  const clear = () => setDraft((d) => ({ ...d, ...CLEAR_PATCH }));
  const apply = () => onApply(draft);

  return (
    <div className={layout === "sheet" ? "flex min-h-full flex-col" : "flex flex-col"}>
      <div className={layout === "sheet" ? "flex-1 px-5 py-4" : "flex-1"}>
        <div className="mb-2 flex min-h-6 items-center justify-between gap-2">
          <p className="text-caption text-ink-muted" aria-live="polite">{n > 0 ? `${n} selected${dirty ? " · not applied yet" : ""}` : dirty ? "Not applied yet" : ""}</p>
          {n > 0 && <button type="button" onClick={clear} className="ls-tap rounded-[4px] px-1 text-label font-semibold text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">Clear all</button>}
        </div>
        <Groups filters={draft} facets={facets} onChange={onChange} money={money} categoryInfo={categoryInfo} categoryHref={categoryHref} onNavigate={onNavigate} loading={loading} />
      </div>

      <div className={`sticky bottom-0 z-10 border-t border-border bg-surface ${layout === "sheet" ? "px-5 py-3" : "-mr-3 mt-3 pr-3 py-3"}`} style={layout === "sheet" ? { paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" } : undefined}>
        {layout === "sheet" ? (
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button variant="secondary" size="lg" onClick={onContinue}>Cancel</Button>
            <Button size="lg" onClick={apply} disabled={none}>{none ? "No results" : `${label}${results}`}</Button>
          </div>
        ) : (
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button variant="secondary" size="md" onClick={clear} disabled={n === 0}>Clear</Button>
            <Button size="md" onClick={apply} disabled={!dirty || none}>{none ? "No results" : `${label}${dirty ? results : ""}`}</Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(FilterPanel);
