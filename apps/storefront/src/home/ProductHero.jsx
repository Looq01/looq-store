import { Link } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import { DEFAULT_STOREFRONT, percentOff } from "@looq-store/shared";
import { Skeleton } from "@looq-store/shared/ui";
import { useStore } from "../store/StoreProvider";
import { api } from "../lib/api";
import { useSWR } from "../lib/swr";
import { available, isInternal, safeHref } from "../lib/format";
import useMediaQuery from "../hooks/useMediaQuery";
import Container from "../components/Container";
import StoreImg from "../components/StoreImg";

export const DESKTOP = "(min-width: 1024px)";
/** How many products the hero shows: one large and two small on a phone, one large and four small on a desktop. */
export const heroCount = (desktop) => (desktop ? 5 : 3);

/** The newest products worth putting up front: with a photo, the ones in stock first. The rail below uses this to skip them. */
export function heroPicks(items, count) {
  const usable = (items || []).filter((p) => p.images?.[0]);
  const inStock = usable.filter((p) => p.stock !== 0 && p.variants?.some(available));
  return [...inStock, ...usable.filter((p) => !inStock.includes(p))].slice(0, count);
}

function Tile({ product, big = false, priority, className = "" }) {
  const { money } = useStore();
  const off = percentOff(product.price, product.compareAtPrice);
  const varies = product.variants?.some((v) => v.price !== product.price);
  return (
    <Link to={`/product/${encodeURIComponent(product.handle)}`}
      className={`group relative block min-h-0 overflow-hidden rounded-card bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-bg ${className}`}>
      <span className="absolute inset-0 block transition-transform duration-700 ease-ls-out group-hover:scale-[1.04] motion-reduce:transform-none motion-reduce:transition-none">
        <StoreImg src={product.images[0]} alt={product.title} ratio={null} priority={priority} maxWidth={big ? 800 : 480} sizes={big ? "(min-width:1024px) 33vw, 100vw" : "(min-width:1024px) 22vw, 50vw"} />
      </span>
      {off > 0 && <span className="absolute left-2 top-2 rounded-pill bg-accent px-2 py-0.5 text-xs font-semibold uppercase tracking-[0.06em] text-accent-ink">{off}% off</span>}
      <span className={`absolute inset-x-2 bottom-2 block rounded-tile bg-surface/95 backdrop-blur ${big ? "px-4 py-3" : "px-2.5 py-1.5"}`}>
        <span className={`block truncate text-ink ${big ? "text-body font-medium" : "text-label"}`}>{product.title}</span>
        <span className={`flex items-baseline gap-1.5 font-bold text-ink ${big ? "text-title" : "text-body"}`}>
          <span className="truncate">{varies && "From "}{money(product.price, product.currency)}</span>
          {off > 0 && big && <span className="text-label font-normal text-ink-muted line-through">{money(product.compareAtPrice, product.currency)}</span>}
        </span>
      </span>
    </Link>
  );
}

function ShopAll({ href, children, className }) {
  const h = safeHref(href) || "/shop";
  const cls = `group h-12 items-center justify-center gap-2 rounded-[12px] bg-ink px-6 text-body font-semibold text-bg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 ${className}`;
  const body = <>{children}<ArrowRight size={18} weight="bold" className="transition-transform group-hover:translate-x-1" aria-hidden="true" /></>;
  return isInternal(h) ? <Link to={h} className={cls}>{body}</Link> : <a href={h} className={cls} target="_blank" rel="noopener noreferrer">{body}</a>;
}

/** Where each small tile sits, so that two, three or four of them always fill the space. */
const spot = (i, n) => {
  if (n === 1) return "col-span-2 aspect-[2/1] lg:row-span-2";
  if (n === 2 || (n === 3 && i === 0)) return "aspect-square lg:row-span-2";
  return "aspect-square";
};

/**
 * The hero when the owner has not set a picture: the shop's own products, with names and prices, each one a tap away.
 * The owner's own headline and text win when they have written them; otherwise the shop's name says where you are.
 */
export default function ProductHero({ slide, first }) {
  const { config } = useStore();
  const desktop = useMediaQuery(DESKTOP);
  const { data, loading } = useSWR("hero:newest", () => api.products({ sort: "newest", limit: 12 }), { ttl: 60000 });
  const picks = heroPicks(data?.items, heroCount(desktop));
  const [lead, ...rest] = picks;
  const total = Number(data?.total) || data?.items?.length || 0;
  const tagline = config.tagline && config.tagline !== DEFAULT_STOREFRONT.tagline ? config.tagline : "";
  const title = slide.title || `New at ${config.storeName}`;
  const subtitle = slide.subtitle || tagline;
  const cta = slide.cta || (total > 1 ? `Shop all ${total.toLocaleString()} products` : "Shop now");
  const H = first ? "h1" : "h2";
  const waiting = loading && !data;
  const bare = !waiting && !lead;

  return (
    <Container className={bare ? "py-14 sm:py-20" : "pb-6 pt-4 sm:pb-8 sm:pt-6"}>
      <div className={bare ? "" : "lg:grid lg:h-[clamp(420px,calc(100dvh-240px),560px)] lg:grid-cols-[minmax(260px,1fr)_minmax(0,1.35fr)_minmax(0,1.7fr)] lg:grid-rows-1 lg:gap-4"}>
        <header className="mb-3 min-w-0 sm:mb-4 lg:mb-0 lg:flex lg:flex-col lg:items-start lg:justify-center lg:pr-6">
          {slide.eyebrow && <p className="mb-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-muted lg:mb-3">{slide.eyebrow}</p>}
          <H className="text-balance break-words text-[26px] font-extrabold leading-8 tracking-[-0.03em] sm:text-[34px] sm:leading-10 lg:text-[36px] lg:leading-[1.08] xl:text-[44px]">{title}</H>
          {subtitle && <p className="mt-1 line-clamp-2 max-w-md text-body text-ink-muted lg:mt-4 lg:line-clamp-4 lg:text-[17px] lg:leading-6">{subtitle}</p>}
          <ShopAll href={slide.href} className={`mt-6 ${bare ? "inline-flex" : "hidden lg:inline-flex"}`}>{cta}</ShopAll>
        </header>

        {waiting && (
          <>
            <Skeleton className="aspect-[4/3] w-full lg:aspect-auto lg:h-full" rounded="rounded-card" />
            <div className="mt-3 grid grid-cols-2 gap-3 lg:mt-0 lg:grid-rows-2 lg:gap-4">
              {Array.from({ length: heroCount(desktop) - 1 }, (_, i) => <Skeleton key={i} className="aspect-square w-full lg:aspect-auto lg:h-full" rounded="rounded-card" />)}
            </div>
          </>
        )}
        {lead && (
          <>
            <Tile product={lead} big priority={first} className={`aspect-[4/3] sm:aspect-[2/1] lg:aspect-auto ${rest.length ? "" : "lg:col-span-2"}`} />
            {rest.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-3 lg:mt-0 lg:min-h-0 lg:grid-rows-2 lg:gap-4">
                {rest.map((p, i) => <Tile key={p.id} product={p} priority={first} className={`${spot(i, rest.length)} lg:aspect-auto`} />)}
              </div>
            )}
          </>
        )}
      </div>
      {!bare && <ShopAll href={slide.href} className="mt-4 flex w-full lg:hidden">{cta}</ShopAll>}
    </Container>
  );
}
