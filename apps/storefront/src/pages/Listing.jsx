import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useNavigationType, useParams, useSearchParams } from "react-router-dom";
import { FunnelSimple, MagnifyingGlass, SquaresFour } from "@phosphor-icons/react";
import { Button, EmptyState, Select } from "@looq-store/shared/ui";
import useInfiniteProducts, { PAGE_SIZE } from "../hooks/useInfiniteProducts";
import { useCategoryInfo } from "../hooks/useCategoryTree";
import useOverflowing from "../hooks/useOverflowing";
import usePageTitle from "../hooks/usePageTitle";
import useMediaQuery from "../hooks/useMediaQuery";
import { useStore } from "../store/StoreProvider";
import { CLEAR_PATCH, SORTS, activeFilterCount, categoryHref, filterChips, filtersFromParams, pageFromParams, paramsFromFilters, toApiQuery } from "../lib/filters";
import { readScroll, saveScroll, scrollKey } from "../lib/scroll";
import Container from "../components/Container";
import Breadcrumb from "../components/Breadcrumb";
import VirtualGrid from "../components/VirtualGrid";
import ErrorState from "../components/ErrorState";
import StoreImg from "../components/StoreImg";
import { CardSkeleton, ProductGridSkeleton } from "../components/Skeletons";
import FilterPanel from "../filters/FilterPanel";
import FilterSheet from "../filters/FilterSheet";
import ActiveFilters from "../filters/ActiveFilters";
import SearchBox from "../components/SearchBox";
import AdSlot from "../ads/AdSlot";
import MoreProducts from "../components/MoreProducts";
import Pager from "../components/Pager";
import NotFound from "./NotFound";
import { useAds } from "../ads/AdsProvider";

/** Insert one in-feed ad after every `everyN` products (never as the last item). */
function withAds(items, everyN, dropped) {
  if (!everyN || everyN < 2) return items.map((product) => ({ kind: "p", product }));
  const out = [];
  let slot = 0;
  items.forEach((product, i) => {
    out.push({ kind: "p", product });
    if ((i + 1) % everyN === 0 && i < items.length - 1) {
      const key = `ad-${slot}`;
      if (!dropped.has(key)) out.push({ kind: "ad", key, index: slot });
      slot += 1;
    }
  });
  return out;
}

function Subcategories({ items, buildHref }) {
  if (!items.length) return null;
  const withImg = items.some((c) => c.image);
  return (
    <nav aria-label="Subcategories" className="no-scrollbar -mx-4 mb-4 flex gap-2.5 overflow-x-auto px-4 pb-1 md:-mx-6 md:px-6 lg:mx-0 lg:px-0">
      {items.slice(0, 40).map((c) => withImg ? (
        <Link key={c.handle} to={buildHref(c.handle)} className="group flex w-[76px] shrink-0 flex-col items-center gap-1.5 rounded-tile text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
          <span className="block h-[68px] w-[68px] overflow-hidden rounded-full ring-1 ring-border"><StoreImg src={c.image} alt="" ratio={null} maxWidth={68} sizes="68px" /></span>
          <span className="line-clamp-2 w-full break-words text-[12px] font-medium leading-4 text-ink">{c.name}</span>
        </Link>
      ) : (
        <Link key={c.handle} to={buildHref(c.handle)} className="inline-flex h-9 max-lg:h-11 shrink-0 items-center gap-1.5 rounded-pill border border-border bg-surface px-4 text-label text-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
          {c.name}{c.productCount != null && <span className="text-ink-muted">{c.productCount}</span>}
        </Link>
      ))}
    </nav>
  );
}

export default function Listing() {
  const splat = useParams()["*"] || "";
  const location = useLocation();
  const { pathname } = location;
  const navigate = useNavigate();
  const navType = useNavigationType();
  const [sp] = useSearchParams();
  const { money, caps } = useStore();
  const filterable = caps?.facets !== false; // some backends (e.g. Medusa) can't compute facets: no filter UI then
  const sorts = SORTS.filter((x) => !caps?.sorts || caps.sorts.includes(x.value));
  const ads = useAds();
  const desktop = useMediaQuery("(min-width: 1024px)");
  const tablet = useMediaQuery("(min-width: 768px)") && !desktop;

  const isSearch = pathname === "/search";
  const pathCategory = pathname.startsWith("/c/") ? decodeURIComponent(splat).replace(/^\/+|\/+$/g, "") : "";
  const committed = useMemo(() => filtersFromParams(sp, pathCategory), [sp, pathCategory]);
  // this list stays mounted while it animates out, already reading the next page's URL: it must not jump back to page 1 then
  const startPage = useRef(1);
  if (/^\/(shop|search|c)(\/|$)/i.test(pathname)) startPage.current = isSearch ? 1 : pageFromParams(sp, { onCategoryPath: pathname.startsWith("/c/") });
  const page = startPage.current;

  /* ----- the URL is the only source of truth: filters change only when a navigation happens (Apply, chip, sort, category link) ----- */
  const lastNav = useRef(0);
  const urlFor = useCallback((f) => {
    const search = paramsFromFilters(f, { withCategory: isSearch }).toString();
    const path = isSearch ? "/search" : f.category ? categoryHref(f.category) : "/shop";
    return `${path}${search ? `?${search}` : ""}`;
  }, [isSearch]);
  const go = useCallback((f) => {
    const url = urlFor(f);
    if (url === `${pathname}${location.search}` || (page > 1 && url === urlFor(committed))) return; // nothing changed
    const replace = Date.now() - lastNav.current < 700; // rapid tweaks replace; discrete steps are history entries
    lastNav.current = Date.now();
    navigate(url, { replace });
  }, [navigate, urlFor, pathname, location.search, page, committed]);
  const onChangeNow = useCallback((patch) => go({ ...committed, ...patch }), [go, committed]);
  const applyAll = useCallback((f) => go(f), [go]);

  /* ----- data ----- */
  const query = useMemo(() => toApiQuery(committed), [committed]);
  const memoryKey = scrollKey(location);
  const saved = navType === "POP" ? readScroll(memoryKey) : null;
  const { items, total, facets, loading, error, loadingMore, moreError, hasMore, loadMore, reload } = useInfiniteProducts(query, { targetCount: saved?.n || 0, page });
  const { info, error: infoError } = useCategoryInfo(committed.category);
  const notFound = infoError?.status === 404 && !loading && items.length === 0;
  useEffect(() => { if (items.length) saveScroll(memoryKey, { n: items.length }); }, [items.length, memoryKey]);

  const catName = info?.category?.name || (committed.category ? committed.category.split("/").pop() : "");
  const title = isSearch ? (committed.q ? `Results for “${committed.q}”` : "Search") : committed.category ? catName : committed.q ? `Results for “${committed.q}”` : "All products";
  // the Worker serves only the plain list page by page: a sorted or filtered view has no pager
  const paged = !isSearch && !paramsFromFilters(committed, { withCategory: !pathname.startsWith("/c/") }).toString();
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pagerPath = committed.category ? categoryHref(committed.category) : "/shop";
  const pastEnd = page > 1 && !loading && !error && total > 0 && page > pages;
  // worded as worker/pages.js words it, so the tab keeps the title the server sent
  usePageTitle(
    pastEnd ? "Page not found" : isSearch ? (committed.q ? `Search: ${committed.q}` : "Search") : [catName || "Shop", page > 1 ? `Page ${page}` : ""].filter(Boolean).join(" — "),
    (!committed.category || isSearch || !!info || !!infoError) && (page === 1 || !loading),
  );

  /* ----- links that keep the shopper's context when changing category ----- */
  const categoryLink = useCallback((handle) => {
    const keep = { ...committed, category: handle, color: [], size: [], tag: [], attrs: {} };
    const search = paramsFromFilters(keep, { withCategory: isSearch }).toString();
    return `${isSearch ? "/search" : categoryHref(handle)}${search ? `?${search}` : ""}`;
  }, [committed, isSearch]);

  /* ----- in-feed ads ----- */
  const infeed = (ads.config.placements || []).find((p) => p.id === "listing.infeed");
  const everyN = ads.config.enabled && infeed?.enabled ? infeed.everyN || 8 : 0;
  const [dropped, setDropped] = useState(() => new Set());
  useEffect(() => { setDropped(new Set()); }, [location.key, query]);
  const onAdCollapse = useCallback((key) => setDropped((d) => (d.has(key) ? d : new Set(d).add(key))), []);
  const entries = useMemo(() => withAds(items, everyN, dropped), [items, everyN, dropped]);
  const adContext = useMemo(() => ({ category: committed.category, q: committed.q }), [committed.category, committed.q]);

  /* ----- infinite scroll: fetch the next page ~1.5 screens before the end ----- */
  const sentinel = useRef(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || loadingMore || moreError || loading || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) loadMore(); }, { rootMargin: "0px 0px 150% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loadingMore, moreError, loading, items.length, loadMore]);

  // a new filter/sort/category starts at the top (back/forward restores the old position instead, see Layout)
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    if (navType !== "POP") window.scrollTo(0, 0);
  }, [location.pathname, location.search]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ----- sidebar scroll box ----- */
  const aside = useRef(null);
  const tall = useOverflowing(aside, desktop);

  const [sheet, setSheet] = useState(false);
  const chips = useMemo(() => filterChips(committed, { money }), [committed, money]);
  const n = activeFilterCount(committed);
  const crumbs = [{ to: "/", label: "Home" }, ...((info?.breadcrumb || []).map((b, i, a) => ({ to: i < a.length - 1 ? categoryLink(b.handle) : undefined, label: b.name })))];
  if (!info?.breadcrumb?.length) crumbs.push({ label: committed.category ? catName : isSearch ? "Search" : "Shop" });
  const children = info?.children?.length ? info.children : (facets?.categories || []).map((c) => ({ handle: c.handle, name: c.name, productCount: c.count }));
  // nothing found and nothing to loosen: the filter rail and toolbar would be empty boxes
  const nothing = !loading && !error && items.length === 0 && n === 0;
  const showFilters = filterable && !nothing;
  const side = desktop && showFilters;
  // A category, search or filter narrows the shop; once its matches run out, the rest of the shop follows below.
  const narrowed = !!(committed.category || committed.q || n > 0);

  const clearFilters = () => onChangeNow({ ...CLEAR_PATCH });
  const removeChip = (c) => onChangeNow(c.patch);
  const totalLabel = loading && !items.length ? "Loading…" : `${total.toLocaleString()} ${total === 1 ? "result" : "results"}`;

  if (pastEnd) return <NotFound />;

  if (notFound) {
    return (
      <Container className="py-10">
        <EmptyState icon={SquaresFour} title="Category not found" description="It may have been renamed or removed." actionLabel="Browse all products" onAction={() => navigate("/shop")} />
      </Container>
    );
  }

  const sortSelect = (
    <div className="ml-auto min-w-0 max-w-60 flex-1 sm:w-60 sm:flex-none">
      {/* phones: the long names drop the "Sort: " prefix so they aren't cut off beside the Filters button */}
      <Select label="Sort by" value={committed.sort} onChange={(v) => onChangeNow({ sort: v })} options={sorts.map((s) => ({ value: s.value, label: desktop || tablet || s.label.length <= 10 ? `Sort: ${s.label}` : s.label }))} />
    </div>
  );

  const grid = (
    loading && items.length === 0 ? <ProductGridSkeleton count={desktop ? 10 : 6} side={side} />
      : error && items.length === 0 ? <ErrorState error={error} onRetry={reload} />
      : items.length === 0 ? (
        <>
          <EmptyState icon={isSearch ? MagnifyingGlass : SquaresFour} title={isSearch && committed.q ? `No results for “${committed.q}”` : "No products found"} description={n > 0 ? "Try removing a few filters." : isSearch ? "Check the spelling or try a more general search." : "Nothing here yet. Browse all products instead."} actionLabel={n > 0 ? "Clear filters" : "Browse all products"} onAction={n > 0 ? clearFilters : () => navigate("/shop")} />
          {narrowed && <MoreProducts title="You might like these" side={side} />}
        </>
      ) : (
        <>
          <VirtualGrid entries={entries} side={side} adContext={adContext} onAdCollapse={onAdCollapse} reveal={!saved} />
          <div ref={sentinel} aria-hidden="true" className="h-px" />
          {loadingMore && <div className="ls-grid mt-6 sm:mt-8" role="status" aria-label="Loading more products">{Array.from({ length: 6 }, (_, i) => <CardSkeleton key={i} className={i >= 2 ? "max-md:hidden" : ""} />)}</div>}
          {moreError && (
            <div role="alert" className="mt-8 flex flex-col items-center gap-2 text-center">
              <p className="text-body text-ink-muted">{moreError.message || "Couldn't load more products."}</p>
              <Button variant="secondary" onClick={loadMore}>Try again</Button>
            </div>
          )}
          {paged && <Pager path={pagerPath} page={page} pages={pages} className="mt-10" />}
          {!hasMore && !loadingMore && !moreError && (narrowed
            ? <MoreProducts exclude={items} side={side} />
            : <p className="mt-10 text-center text-label text-ink-muted" role="status">That's everything in the shop for now.</p>)}
        </>
      )
  );

  return (
    <Container className="py-5 sm:py-6 lg:py-8">
      {crumbs.length > 2 && <Breadcrumb items={crumbs} className="mb-3" />}
      <header className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[26px] font-extrabold leading-9 tracking-[-0.02em] text-ink sm:text-[32px] sm:leading-10">{title}</h1>
          <p className="mt-0.5 text-body text-ink-muted" aria-live="polite">{totalLabel}</p>
        </div>
        {desktop && !nothing && sortSelect}
      </header>

      <Subcategories items={children} buildHref={categoryLink} />

      {/*
        Toolbar. Laptop / 27in: static row, filters live in the left sidebar and search in the navbar.
        Tablet / phone: a sticky bar right under the navbar (Filter left, Sort right; tablets also get search in the middle)
        that follows the navbar as it hides and shows, so filter + sort never scroll out of reach.
      */}
      <div className={nothing || (desktop && !chips.length) ? "hidden" : "mb-4"}>
        <div className="sticky z-30 -mx-4 flex items-center gap-x-3 border-y border-border bg-bg/95 px-4 py-2.5 backdrop-blur transition-[top] duration-300 ease-ls-out md:-mx-6 md:px-6 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:py-3 lg:backdrop-blur-none" style={{ top: "var(--ls-sticky-top, 0px)" }}>
          {filterable && !desktop && (
            <Button variant="secondary" size="md" icon={FunnelSimple} onClick={() => setSheet(true)} aria-haspopup="dialog" className="shrink-0">
              Filters{n > 0 && <span className="ml-0.5 grid h-5 min-w-5 place-items-center rounded-pill bg-ink px-1.5 text-xs font-semibold leading-none text-bg" aria-label={`${n} applied`}>{n}</span>}
            </Button>
          )}
          {tablet && <SearchBox className="min-w-0 flex-1" />}
          {desktop && <div className="min-w-0 flex-1 empty:hidden"><ActiveFilters chips={chips} onRemove={removeChip} onClear={clearFilters} /></div>}
          {!desktop && sortSelect}
        </div>
        {!desktop && chips.length > 0 && <div className="pt-3"><ActiveFilters chips={chips} onRemove={removeChip} onClear={clearFilters} /></div>}
      </div>

      <div className={showFilters ? "lg:grid lg:grid-cols-[250px_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[270px_minmax(0,1fr)] xl:gap-12" : ""}>
        {side && (
          <aside ref={aside} aria-label="Filters" style={{ top: "calc(var(--ls-sticky-top, 0px) + 1rem)", maxHeight: "calc(100dvh - var(--ls-sticky-top, 0px) - 2rem)" }} className={`no-scrollbar sticky self-start overflow-y-auto pr-3 transition-[top] duration-300 ease-ls-out ${tall ? "overscroll-contain" : ""}`}>
            <FilterPanel layout="sidebar" filters={committed} facets={facets} total={total} onApply={applyAll} money={money} categoryInfo={info} categoryHref={categoryLink} loading={loading} />
          </aside>
        )}
        <div className="min-w-0">
          <AdSlot placement="listing.top" context={adContext} className="mb-5" />
          {paged && page > 1 && items.length > 0 && <Pager top path={pagerPath} page={page} pages={pages} className="mb-5" />}
          {grid}
        </div>
      </div>

      {filterable && !desktop && <FilterSheet open={sheet} onClose={() => setSheet(false)} filters={committed} facets={facets} total={total} money={money} categoryInfo={info} categoryHref={categoryLink} onApply={(f) => { setSheet(false); applyAll(f); }} />}
    </Container>
  );
}
