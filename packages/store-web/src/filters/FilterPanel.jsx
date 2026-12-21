import { memo, useMemo } from "react";
import FilterGroup from "./FilterGroup";
import { CheckList, ChipGrid, SingleList, Swatches } from "./Lists";
import PriceRange, { PriceBoxes } from "./PriceRange";
import CategoryFacet from "./CategoryFacet";

const hasValues = (a) => Array.isArray(a) && a.length > 0;
const cnt = (a) => (Array.isArray(a) ? a.length : 0);

/**
 * Facet-driven filter groups (used by the desktop sidebar and the mobile sheet).
 * `filters` = current filter state, `facets` = server facets (may be missing: simple fallback), `onChange(patch)` merges into filters.
 */
function FilterPanel({ filters, facets, onChange, money, categoryInfo, categoryHref, onNavigate, loading }) {
  const f = filters;
  const attrNames = useMemo(() => Object.keys(facets?.attributes || {}).filter((k) => hasValues(facets.attributes[k]) || cnt(f.attrs[k])).sort((a, b) => a.localeCompare(b)), [facets, f.attrs]);
  const setAttr = (name, vals) => onChange({ attrs: { ...f.attrs, [name]: vals } });

  if (!facets) {
    return (
      <div className="space-y-5" aria-busy={loading || undefined}>
        <FilterGroup id="price" title="Price"><PriceBoxes min={f.minPrice} max={f.maxPrice} onChange={onChange} /></FilterGroup>
        <FilterGroup id="stock" title="Availability">
          <label className="flex min-h-9 cursor-pointer items-center gap-2.5 px-1 text-body text-ink">
            <input type="checkbox" checked={f.inStock} onChange={(e) => onChange({ inStock: e.target.checked })} style={{ accentColor: "var(--ls-ink)" }} className="h-4 w-4" /> In stock only
          </label>
        </FilterGroup>
        {loading && <p className="text-caption text-ink-muted" role="status">Loading filters…</p>}
      </div>
    );
  }

  const cats = facets.categories || [];
  const showCats = cats.length > 0 || !!f.category;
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
          <label className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-[6px] px-1 text-body text-ink hover:bg-tile">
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

export default memo(FilterPanel);
