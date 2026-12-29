import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import { api } from "../lib/api";
import { useSWR } from "../lib/swr";
import { categoryHref, emptyFilters, toApiQuery } from "../lib/filters";
import { useCategoryInfo, useCategoryTree } from "../hooks/useCategoryTree";
import { warmListing } from "../hooks/useInfiniteProducts";
import { prefetchRoute } from "../routes";
import useInView from "../hooks/useInView";
import StoreImg from "../components/StoreImg";
import { Skeleton } from "@looq-store/shared/ui";

/** Category picture: its own image, else the first product's photo (fetched only once the tile is near the screen). */
function useCover(cat, near) {
  const need = !cat.image && near;
  const { data } = useSWR(need ? `products:cover:${cat.handle}` : null, () => api.products({ category: cat.handle, limit: 1 }), { ttl: 300000, enabled: need });
  return cat.image || data?.items?.[0]?.images?.[0] || "";
}

const warm = (handle) => { prefetchRoute("Listing"); warmListing(toApiQuery({ ...emptyFilters(), category: handle })); };
const focusCls = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2";

function Tile({ cat, variant, radius }) {
  const ref = useRef(null);
  const near = useInView(ref, { rootMargin: "400px 0px" });
  const cover = useCover(cat, near);
  const to = categoryHref(cat.handle);
  const hot = { onPointerEnter: () => warm(cat.handle), onFocus: () => warm(cat.handle) };
  if (variant === "chips") {
    return <Link ref={ref} to={to} {...hot} className={`inline-flex h-10 items-center gap-2 rounded-pill border border-current/20 px-4 text-label font-medium hover:bg-tile hover:text-ink ${focusCls}`}>{cat.name}{cat.productCount ? <span className="opacity-60">{cat.productCount}</span> : null}</Link>;
  }
  if (variant === "tile") {
    return (
      <Link ref={ref} to={to} {...hot} className={`group relative block overflow-hidden bg-tile ${radius || "rounded-card"} ${focusCls}`}>
        <StoreImg src={cover} alt="" ratio="4/5" maxWidth={420} sizes="(min-width:1280px) 16vw, (min-width:768px) 25vw, 50vw" imgClassName="transition-transform duration-700 ease-ls-out group-hover:scale-105" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-3.5 text-white sm:p-4">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold leading-5 tracking-[-0.01em] sm:text-[17px] sm:leading-6">{cat.name}</p>
            {cat.productCount != null && <p className="text-caption text-white/80">{cat.productCount.toLocaleString()} {cat.productCount === 1 ? "item" : "items"}</p>}
          </div>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-pill bg-white/90 text-ink transition-transform duration-300 group-hover:translate-x-0.5"><ArrowRight size={14} weight="bold" aria-hidden="true" /></span>
        </div>
      </Link>
    );
  }
  return (
    <li ref={ref} className="w-[76px] shrink-0 lg:w-[96px]">
      <Link to={to} {...hot} className={`group flex flex-col items-center gap-1.5 rounded-tile text-center ${focusCls}`}>
        <span className="block h-[72px] w-[72px] overflow-hidden rounded-full bg-tile ring-1 ring-border transition-transform duration-300 group-active:scale-95 lg:h-[92px] lg:w-[92px]">
          <StoreImg src={cover} alt="" ratio={null} maxWidth={96} sizes="92px" />
        </span>
        <span className="line-clamp-2 w-full break-words text-[12px] font-medium leading-4 lg:text-[13px]">{cat.name}</span>
      </Link>
    </li>
  );
}

function Manual({ handle, variant, radius }) {
  const { info, error } = useCategoryInfo(handle);
  if (error) return null;
  if (!info) return variant === "chips" ? <Skeleton className="h-10 w-24" rounded="rounded-pill" /> : variant === "tile" ? <Skeleton className="aspect-[4/5] w-full" rounded="rounded-card" /> : <li className="w-[76px] shrink-0 lg:w-[96px]"><Skeleton className="h-[72px] w-[72px] lg:h-[92px] lg:w-[92px]" rounded="rounded-full" /></li>;
  return <Tile cat={info.category} variant={variant} radius={radius} />;
}

export default function CategoriesSection({ section, radius }) {
  const p = section.props || {};
  const variant = ["round", "tile", "chips"].includes(p.variant) ? p.variant : "round";
  const limit = Math.max(1, Math.min(40, Number(p.limit) || 12));
  const top = useCategoryTree(2);
  const manual = p.source === "manual";
  const handles = manual ? (Array.isArray(p.handles) ? p.handles : []).filter((h) => typeof h === "string" && h).slice(0, limit) : [];
  const cats = manual ? [] : top.items.slice(0, limit);
  // the marker lets the section hide its heading and padding too
  if (manual ? !handles.length : !top.loading && !cats.length) return <span data-empty-section hidden />;

  const wrap = (kids) => variant === "round"
    ? <ul className="no-scrollbar -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 lg:gap-6" aria-label={section.title || "Categories"}>{kids}</ul>
    : variant === "tile"
      ? <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-6">{kids}</div>
      : <div className="flex flex-wrap gap-2.5">{kids}</div>;

  if (manual) return wrap(handles.map((h) => <Manual key={h} handle={h} variant={variant} radius={radius} />));
  if (top.loading && !cats.length) return wrap(Array.from({ length: Math.min(limit, 8) }, (_, i) => variant === "round" ? <li key={i} className="w-[76px] shrink-0"><Skeleton className="h-[72px] w-[72px]" rounded="rounded-full" /></li> : variant === "tile" ? <Skeleton key={i} className="aspect-[4/5] w-full" rounded="rounded-card" /> : <Skeleton key={i} className="h-10 w-24" rounded="rounded-pill" />));
  return wrap(cats.map((c) => <Tile key={c.handle} cat={c} variant={variant} radius={radius} />));
}
