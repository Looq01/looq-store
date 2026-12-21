import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";

import { FunnelSimple, MagnifyingGlass, SquaresFour, X } from "@phosphor-icons/react";
import { BottomSheet, Button, Chip, EmptyState, Input, Select } from "@looq-store/core/ui";
import useProductList from "../hooks/useProductList";
import usePageTitle from "../hooks/usePageTitle";
import useMediaQuery from "../hooks/useMediaQuery";
import { useStore } from "../store/StoreProvider";
import Container from "../components/Container";
import ProductGrid from "../components/ProductGrid";
import ErrorState from "../components/ErrorState";

const SORTS = [
  { value: "newest", label: "Sort: Newest" },
  { value: "featured", label: "Sort: Featured" },
  { value: "price-asc", label: "Sort: Price low to high" },
  { value: "price-desc", label: "Sort: Price high to low" },
];
const GENDERS = ["Women", "Men", "Kids", "Unisex"];

function Filters({ value, onChange, currency }) {
  const [min, setMin] = useState(value.minPrice ?? "");
  const [max, setMax] = useState(value.maxPrice ?? "");
  useEffect(() => { setMin(value.minPrice ?? ""); setMax(value.maxPrice ?? ""); }, [value.minPrice, value.maxPrice]);
  const commitPrice = () => onChange({ minPrice: min === "" ? "" : Math.max(0, Number(min)), maxPrice: max === "" ? "" : Math.max(0, Number(max)) });
  return (
    <div className="space-y-7">
      <fieldset className="min-w-0">
        <legend className="mb-3 text-label font-semibold text-ink">Gender</legend>
        <div className="flex flex-wrap gap-2">
          <Chip label="All" selected={!value.gender} onClick={() => onChange({ gender: "" })} />
          {GENDERS.map((g) => <Chip key={g} label={g} selected={value.gender === g} onClick={() => onChange({ gender: value.gender === g ? "" : g })} />)}
        </div>
      </fieldset>
      <fieldset className="min-w-0">
        <legend className="mb-3 text-label font-semibold text-ink">Price {currency ? <span className="font-normal text-ink-muted">({currency})</span> : null}</legend>
        <form className="flex items-start gap-2" onSubmit={(e) => { e.preventDefault(); commitPrice(); }}>
          <Input className="min-w-0 flex-1" aria-label="Minimum price" type="number" inputMode="numeric" min="0" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value)} onBlur={commitPrice} />
          <span className="mt-3 text-ink-muted" aria-hidden="true">–</span>
          <Input className="min-w-0 flex-1" aria-label="Maximum price" type="number" inputMode="numeric" min="0" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value)} onBlur={commitPrice} />
          <button type="submit" className="sr-only">Apply price</button>
        </form>
      </fieldset>
    </div>
  );
}

export default function Listing() {
  const { category: routeCat } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const { source } = useStore();

  const desktop = useMediaQuery("(min-width: 1024px)");
  const [sheet, setSheet] = useState(false);
  const [draft, setDraft] = useState({});

  const isSearch = pathname === "/search";
  const q = isSearch ? sp.get("q") || "" : "";
  const category = routeCat ? decodeURIComponent(routeCat) : sp.get("category") || "";
  const brand = sp.get("brand") || "";
  const gender = sp.get("gender") || "";
  const minPrice = sp.get("minPrice") || "";
  const maxPrice = sp.get("maxPrice") || "";
  const sort = sp.get("sort") || (isSearch ? "featured" : "newest");

  const params = useMemo(
    () => ({ q: q || undefined, category: category || undefined, brand: brand || undefined, gender: gender || undefined, minPrice: minPrice || undefined, maxPrice: maxPrice || undefined, sort }),
    [q, category, brand, gender, minPrice, maxPrice, sort]
  );
  const { items, total, categories, loading, loadingMore, error, hasMore, loadMore, reload } = useProductList(params);

  const title = isSearch ? (q ? `Results for “${q}”` : "Search") : category || brand || "All products";
  usePageTitle(isSearch ? (q ? `Search: ${q}` : "Search") : category || brand || "Shop");

  const update = (patch) => {
    const n = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(patch)) (v === "" || v == null ? n.delete(k) : n.set(k, String(v)));
    setSp(n, { replace: true });
  };
  const setCategory = (name) => {
    if (routeCat !== undefined || pathname === "/shop") {
      const rest = new URLSearchParams(sp);
      rest.delete("category");
      const s = rest.toString();
      navigate(`${name ? `/c/${encodeURIComponent(name)}` : "/shop"}${s ? `?${s}` : ""}`);
    } else update({ category: name });
  };
  const clearAll = () => {
    if (isSearch) setSp(q ? { q } : {}, { replace: true });
    else navigate("/shop", { replace: true });
  };

  const activeCount = [brand, gender, minPrice, maxPrice].filter(Boolean).length;
  const chips = [
    brand && { k: "brand", label: `Brand: ${brand}`, clear: () => update({ brand: "" }) },
    gender && { k: "gender", label: gender, clear: () => update({ gender: "" }) },
    (minPrice || maxPrice) && { k: "price", label: `${minPrice ? source.currency + " " + minPrice : "Any"} – ${maxPrice ? maxPrice : "Any"}`, clear: () => update({ minPrice: "", maxPrice: "" }) },
  ].filter(Boolean);

  const openSheet = () => { setDraft({ gender, minPrice, maxPrice }); setSheet(true); };
  const filtersValue = { gender, minPrice, maxPrice };

  const side = desktop;
  const grid = <ProductGrid products={items} side={side} />;

  return (
    <Container className="py-6 sm:py-8 lg:py-10">
      <header className="mb-5">
        <h1 className="text-[28px] font-extrabold leading-9 tracking-[-0.02em] text-ink sm:text-[36px] sm:leading-[44px]">{title}</h1>
        <p className="mt-1 text-body text-ink-muted" aria-live="polite">{loading ? "Loading…" : `${total} ${total === 1 ? "product" : "products"}`}</p>
      </header>

      {categories.length > 0 && (
        <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 md:-mx-6 md:px-6 lg:mx-0 lg:px-0" role="group" aria-label="Categories">
          <Chip label="All" selected={!category} onClick={() => setCategory("")} />
          {categories.map((c) => <Chip key={c.name} label={c.name} count={c.count} selected={category === c.name} onClick={() => setCategory(category === c.name ? "" : c.name)} />)}
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-2 border-y border-border py-3">
        {!desktop && (
          <Button variant="secondary" size="sm" icon={FunnelSimple} onClick={openSheet}>Filters{activeCount > 0 ? ` (${activeCount})` : ""}</Button>
        )}
        {chips.map((c) => (
          <button key={c.k} type="button" onClick={c.clear} className="inline-flex h-9 items-center gap-1.5 rounded-pill bg-tile px-3 text-label text-ink hover:bg-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink" aria-label={`Remove filter ${c.label}`}>
            {c.label} <X size={12} weight="bold" aria-hidden="true" />
          </button>
        ))}
        {(chips.length > 0 || category) && <button type="button" onClick={clearAll} className="px-2 text-label font-medium text-ink-muted underline underline-offset-2 hover:text-ink">Clear all</button>}
        <div className="ml-auto w-56 sm:w-64">
          <Select label="Sort by" value={sort} onChange={(v) => update({ sort: v })} options={SORTS} />
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-10 xl:grid-cols-[240px_minmax(0,1fr)] xl:gap-12">
        {desktop && (
          <aside aria-label="Filters" className="sticky top-24 self-start rounded-card border border-border p-5">
            <Filters value={filtersValue} onChange={update} currency={source.currency} />
          </aside>
        )}
        <div className="min-w-0">
          {loading ? (
            <ProductGrid loading skeletons={desktop ? 8 : 6} side={side} />
          ) : error && items.length === 0 ? (
            <ErrorState error={error} onRetry={reload} />
          ) : items.length === 0 ? (
            <EmptyState icon={isSearch ? MagnifyingGlass : SquaresFour} title={isSearch && q ? `No results for “${q}”` : "No products found"} description={isSearch ? "Check the spelling or try a more general search." : "Try removing a filter or browse all products."} actionLabel={activeCount || category || q ? "Clear filters" : undefined} onAction={clearAll} />
          ) : (
            <>
              {grid}
              {hasMore && (
                <div className="mt-10 flex flex-col items-center gap-2">
                  <p className="text-caption text-ink-muted">Showing {items.length} of {total}</p>
                  <Button variant="secondary" size="lg" loading={loadingMore} onClick={loadMore}>Load more</Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <BottomSheet open={sheet} onClose={() => setSheet(false)} title="Filters">
        <Filters value={draft} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} currency={source.currency} />
        <div className="sticky bottom-0 mt-6 grid grid-cols-2 gap-2 bg-surface pt-3">
          <Button variant="secondary" size="lg" onClick={() => { update({ brand: "", gender: "", minPrice: "", maxPrice: "" }); setSheet(false); }}>Reset</Button>
          <Button size="lg" onClick={() => { update(draft); setSheet(false); }}>Show results</Button>
        </div>
      </BottomSheet>
    </Container>
  );
}
