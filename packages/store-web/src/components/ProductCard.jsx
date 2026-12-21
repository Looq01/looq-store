import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { Check, Heart, Plus } from "@phosphor-icons/react";
import { Truncate, press, spring } from "@looq-store/core/ui";
import { percentOff } from "@looq-store/core";
import { useStore } from "../store/StoreProvider";
import { useWishlist } from "../store/WishlistProvider";
import { available } from "../lib/format";
import { sizeOption, variantForSize } from "../lib/options";
import StoreImg from "./StoreImg";
import WishlistHeart from "./WishlistHeart";
import { api } from "../lib/api";
import { prefetch } from "../lib/swr";
import { prefetchRoute } from "../routes";

const AUTOPLAY_MS = 1400;
const MAX_IMAGES = 5;
const MAX_CHIPS = 4;

/**
 * Store product card (3:4 photo, brand / title / price).
 * Pointer devices: hovering crossfades through the product's photos (with dots) and swaps the text block for
 * wishlist / add-to-bag actions plus size chips. The text block reserves the taller of the two, so the card never changes height.
 * Touch: heart overlay on the photo; `rail` cards also get an outlined "Add" chip.
 */
function ProductCard({ product, index = 0, priority = false, rail = false, reveal = false, ad = false }) {
  const reduced = useReducedMotion();
  const navigate = useNavigate();
  const { money, addItem } = useStore();
  const { has, toggle } = useWishlist();
  const photoRef = useRef(null);

  const images = (product.images || []).slice(0, MAX_IMAGES);
  const multi = images.length > 1;
  const [pos, setPos] = useState({ i: 0, p: -1 }); // active layer + the one fading out underneath
  const [hovered, setHovered] = useState(false);
  const [engaged, setEngaged] = useState(false); // mount the extra photos only once the card has been hovered
  const [added, setAdded] = useState(false);
  const [nudge, setNudge] = useState(false);

  const soldOut = product.stock === 0 || !product.variants.some(available);
  const off = percentOff(product.price, product.compareAtPrice);
  const varies = product.variants.some((v) => v.price !== product.price);
  const wished = has(product.id);
  const url = `/product/${encodeURIComponent(product.handle)}`;
  const warm = useCallback(() => {
    prefetchRoute("ProductDetail");
    prefetch(`product:${product.handle}`, () => api.product(product.handle), 20000);
  }, [product.handle]);

  // size chips only when Size is the single choice the shopper has to make (otherwise colour etc. needs the product page)
  const sizeOpt = sizeOption(product);
  const otherChoices = (product.options || []).some((o) => o !== sizeOpt && o.values.length > 1);
  const sizes = sizeOpt && !otherChoices ? sizeOpt.values : [];
  const direct = product.variants.length === 1 && available(product.variants[0]) ? product.variants[0] : null;

  useEffect(() => {
    if (!multi || reduced || !hovered) {
      setPos((s) => (s.i === 0 ? s : { i: 0, p: s.i }));
      return undefined;
    }
    setEngaged(true);
    setPos((s) => ({ i: 1, p: s.i }));
    const t = setInterval(() => setPos((s) => ({ i: (s.i + 1) % images.length, p: s.i })), AUTOPLAY_MS);
    return () => clearInterval(t);
  }, [hovered, multi, reduced, images.length]);

  const flyFrom = () => {
    const r = photoRef.current?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  };
  const add = async (variant) => {
    const ok = await addItem(product, variant, 1, { from: flyFrom() });
    if (ok) {
      setAdded(true);
      setTimeout(() => setAdded(false), 1400);
    }
  };
  const onAddToBag = () => {
    if (soldOut) return;
    if (direct) add(direct);
    else if (sizes.length > 0) {
      setNudge(true);
      setTimeout(() => setNudge(false), 1800);
    } else navigate(url);
  };
  const onRailAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (direct) add(direct);
    else navigate(url);
  };

  const shownSizes = sizes.slice(0, MAX_CHIPS);
  const moreSizes = sizes.length - shownSizes.length;

  return (
    <motion.div
      className="group relative min-w-0 font-inter"
      {...(reveal && !reduced ? { initial: { opacity: 0, y: 14 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "0px 0px -40px 0px" }, transition: { duration: 0.4, delay: Math.min(index % 12, 8) * 0.04, ease: [0.22, 1, 0.36, 1] } } : {})}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") { setHovered(true); warm(); } }}
      onPointerLeave={() => setHovered(false)}
      onFocus={warm}
    >
      <Link
        to={url}
        className="block rounded-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
      >
        <motion.div whileTap={reduced ? undefined : press} transition={spring}>
          <div ref={photoRef} className={`relative aspect-[3/4] w-full overflow-hidden rounded-tile bg-tile ${soldOut ? "[&_img]:opacity-70" : ""}`}>
            {images.length === 0 ? (
              <StoreImg src={undefined} alt={product.title} ratio={null} />
            ) : (
              images.map((src, i) => {
                if (i > 0 && !engaged) return null;
                const active = pos.i === i;
                const under = pos.p === i;
                return (
                  <div
                    key={`${src}-${i}`}
                    aria-hidden={i > 0 || undefined}
                    className={`absolute inset-0 transition-[opacity,transform] duration-700 ease-ls-out motion-reduce:transition-none ${active || under ? "opacity-100" : "opacity-0"} ${i > 0 ? "pointer-events-none" : ""} ${multi ? "" : "[@media(hover:hover)]:group-hover:scale-[1.04]"}`}
                    style={{ zIndex: active ? 2 : under ? 1 : 0 }}
                  >
                    <StoreImg src={src} alt={i === 0 ? product.title : ""} ratio={null} maxWidth={400} priority={priority && i === 0} />
                  </div>
                );
              })
            )}
            <div className="pointer-events-none absolute left-2 top-2 z-[3] flex flex-col items-start gap-1">
              {soldOut && <span className="rounded-pill bg-ink px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-bg">Sold out</span>}
              {!soldOut && off > 0 && <span className="rounded-pill bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-accent-ink">{off}% off</span>}
            </div>
            {ad && <span className="pointer-events-none absolute bottom-2 left-2 z-[3] rounded-[4px] bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-white backdrop-blur">Ad</span>}
          </div>
        </motion.div>
      </Link>

      {/* overlays that sit on the photo but must not live inside the link */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[4] aspect-[3/4]">
        <WishlistHeart product={product} overlay size={18} className={`pointer-events-auto absolute right-2 top-2 ${wished ? "" : `[@media(hover:hover)]:hidden`}`} />
        {multi && (
          <div aria-hidden="true" className={`absolute inset-x-0 bottom-2 hidden justify-center gap-1 opacity-0 transition-opacity duration-200 [@media(hover:hover)]:flex [@media(hover:hover)]:group-hover:opacity-100`}>
            {images.map((_, i) => <span key={i} className={`h-1.5 rounded-pill bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.15)] transition-all duration-300 ${pos.i === i ? "w-4 opacity-100" : "w-1.5 opacity-60"}`} />)}
          </div>
        )}
        {rail && !soldOut && (
          <button
            type="button"
            onClick={onRailAdd}
            aria-label={direct ? `Add ${product.title} to bag` : `Choose options for ${product.title}`}
            className="pointer-events-auto absolute bottom-2 right-2 hidden h-8 items-center gap-1 rounded-pill border border-ink bg-surface px-3 text-[12px] font-semibold uppercase tracking-[0.04em] text-ink shadow-float [@media(hover:none)]:inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 active:scale-95"
          >
            {added ? <Check size={14} weight="bold" aria-hidden="true" /> : <Plus size={14} weight="bold" aria-hidden="true" />}
            {added ? "Added" : "Add"}
          </button>
        )}
      </div>

      {/* text block: info at rest, actions on hover / keyboard focus (both occupy the same grid cell → height = the taller one) */}
      <div className="mt-2.5 grid min-w-0">
        <Link to={url} tabIndex={-1} className={`col-start-1 row-start-1 min-w-0 transition-opacity duration-200 [@media(hover:hover)]:group-focus-within:opacity-0 [@media(hover:hover)]:group-hover:opacity-0`}>
          {product.brand && <Truncate className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink">{product.brand}</Truncate>}
          <Truncate className="mt-0.5 text-[13px] leading-[18px] text-ink-muted">{product.title}</Truncate>
          <p className="mt-1 flex min-w-0 items-baseline gap-1.5 text-[14px] leading-[18px]">
            <span className="shrink-0 font-semibold text-ink">{varies && "From "}{money(product.price, product.currency)}</span>
            {off > 0 && <span className="shrink-0 text-[12px] text-ink-muted line-through">{money(product.compareAtPrice, product.currency)}</span>}
          </p>
        </Link>

        <div className={`pointer-events-none col-start-1 row-start-1 hidden min-w-0 opacity-0 transition-opacity duration-200 [@media(hover:hover)]:block [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:pointer-events-auto [@media(hover:hover)]:group-focus-within:opacity-100`}>
          <div className="flex gap-1.5">
            <button
              type="button"
              aria-pressed={wished}
              onClick={() => toggle(product.id)}
              className="inline-flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-tile border border-border bg-surface px-1.5 text-[12px] font-semibold text-ink transition-colors hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1"
            >
              <Heart size={14} weight={wished ? "fill" : "regular"} className={wished ? "text-accent" : ""} aria-hidden="true" />
              <span className="truncate">Wishlist</span>
            </button>
            <button
              type="button"
              disabled={soldOut}
              onClick={onAddToBag}
              aria-label={soldOut ? `${product.title} is sold out` : `Add ${product.title} to bag`}
              className="inline-flex h-8 min-w-0 flex-1 items-center justify-center rounded-tile bg-ink px-1.5 text-[12px] font-semibold text-bg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span className="truncate">{soldOut ? "Sold out" : added ? "Added ✓" : nudge ? "Pick a size" : "Add to bag"}</span>
            </button>
          </div>
          {shownSizes.length > 0 && (
            <div role="group" aria-label="Sizes" className={`mt-1.5 flex h-7 flex-nowrap gap-1 rounded-tile ${nudge ? "ls-nudge ring-2 ring-accent ring-offset-2 ring-offset-bg" : ""}`}>
              {shownSizes.map((s) => {
                const v = variantForSize(product, s);
                return (
                  <button
                    key={s}
                    type="button"
                    disabled={!v}
                    onClick={() => v && add(v)}
                    aria-label={v ? `Add size ${s} to bag` : `Size ${s} out of stock`}
                    className={`inline-flex h-7 min-w-[34px] shrink-0 items-center justify-center rounded-tile border px-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 ${v ? "border-border bg-surface text-ink hover:border-ink hover:bg-ink hover:text-bg" : "cursor-not-allowed border-dashed border-border text-ink-muted line-through opacity-50"}`}
                  >
                    {s}
                  </button>
                );
              })}
              {moreSizes > 0 && (
                <Link to={url} aria-label={`${moreSizes} more sizes`} className="inline-flex h-7 min-w-[34px] shrink-0 items-center justify-center rounded-tile border border-border px-1.5 text-[11px] font-medium text-ink-muted hover:border-ink hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">+{moreSizes}</Link>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default memo(ProductCard);
