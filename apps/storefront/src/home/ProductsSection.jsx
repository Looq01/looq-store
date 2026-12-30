import { useRef } from "react";
import { api } from "../lib/api";
import { categoryHref } from "../lib/filters";
import { useSWR } from "../lib/swr";
import useInView from "../hooks/useInView";
import useDensity from "../hooks/useDensity";
import useMediaQuery from "../hooks/useMediaQuery";
import { DESKTOP, heroCount, heroPicks } from "./ProductHero";
import ProductRail from "../components/ProductRail";
import ProductCard from "../components/ProductCard";
import { SponsoredCard } from "../ads/providers/sponsored";
import { CardSkeleton } from "../components/Skeletons";
import SectionHeading from "../components/SectionHeading";

const enc = encodeURIComponent;

/** Map a section's `source`/`value` onto an API query. */
function plan(p, limit) {
  const v = String(p.value || "").trim();
  switch (p.source) {
    case "featured": return { key: `featured`, fetch: () => api.products({ sort: "featured", limit }), all: "/shop?sort=featured" };
    case "category": return v ? { key: `category:${v}`, fetch: () => api.products({ category: v, limit }), all: categoryHref(v) } : null;
    case "collection": return v ? { key: `collection:${v}`, fetch: () => api.products({ collection: v, limit }), all: `/shop?collection=${enc(v)}` } : null;
    case "ids": return v ? { key: `ids:${v}`, fetch: () => api.products({ ids: v, limit }) , all: null } : null;
    case "sponsored": return { key: "sponsored", fetch: () => api.adsSponsored({ limit }), all: null, ad: true };
    case "new":
    default: return { key: "new", fetch: () => api.products({ sort: "newest", limit }), all: "/shop?sort=newest" };
  }
}

export default function ProductsSection({ section, skipHeroPicks = false }) {
  const p = section.props || {};
  const limit = Math.max(1, Math.min(60, Number(p.limit) || 12));
  const pl = plan(p, skipHeroPicks ? limit + heroCount(true) : limit);
  const desktop = useMediaQuery(DESKTOP);
  const ref = useRef(null);
  const near = useInView(ref, { rootMargin: "500px 0px" });
  const density = useDensity();
  const { data, error, loading, refetch } = useSWR(pl && near ? `products:home:${pl.key}:${limit}` : null, pl?.fetch || (() => Promise.resolve({ items: [] })), { ttl: 30000, enabled: !!pl && near });
  if (!pl) return null;
  const shown = skipHeroPicks ? heroPicks(data?.items, heroCount(desktop)) : [];
  const items = (data?.items || []).filter((x) => !shown.includes(x)).slice(0, limit);
  if (near && !loading && !error && items.length === 0) return null; // nothing to show: no empty shell
  const href = p.viewAllHref || pl.all;
  const label = section.title || "Products";
  const waiting = !near || loading;

  return (
    <div ref={ref} aria-label={label}>
      {(section.title || href) && <SectionHeading title={section.title || ""} subtitle={section.subtitle} to={href || undefined} inherit />}
      {error && !data ? (
        <div role="alert" className="flex items-center gap-3 rounded-card border border-current/15 p-4 text-body">
          <span className="opacity-75">Couldn't load these products.</span>
          <button type="button" onClick={refetch} className="font-semibold underline underline-offset-2">Try again</button>
        </div>
      ) : p.layout === "grid" ? (
        <div data-density={density} className="ls-grid">
          {waiting ? Array.from({ length: Math.min(limit, 10) }, (_, i) => <CardSkeleton key={i} />) : items.map((x, i) => (pl.ad ? <SponsoredCard key={x.id} product={x} placement="home.betweenRails" /> : <ProductCard key={x.id} product={x} index={i} reveal />))}
        </div>
      ) : (
        <ProductRail products={items} loading={waiting} label={label} ad={!!pl.ad} />
      )}
    </div>
  );
}
